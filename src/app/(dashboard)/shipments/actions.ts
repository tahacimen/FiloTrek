"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as shipmentService from "@/core/shipment/shipment-service";
import * as ratingService from "@/core/rating/rating-service";
import * as dockReservationService from "@/core/warehouse/dock-reservation-service";
import {
  advanceShipmentStatus,
  assignCarrierForMode,
  cancelShipment,
  revertShipmentStatus,
} from "@/core/shipment/shipment-status";
import { resolveShipmentIncidentAsDispatcher } from "@/core/shipment/shipment-incident";
import { computeRoadDistanceKm } from "@/lib/geo-distance";
import { toActionErrorMessage } from "@/lib/action-error";
import type { LoadType, ShipmentStatus } from "@/generated/prisma/client";

export type ShipmentFormState = { error?: string } | undefined;

/**
 * C2: estimate the road distance (km) between the chosen loading and delivery
 * points for the "Araç Çağır" form. Customer-only (it's their request flow).
 * Returns null km when it couldn't be computed, so the client falls back to a
 * manual entry rather than blocking the request.
 */
export async function estimateDistanceKmAction(
  originQuery: string,
  destinationQuery: string
): Promise<{ km: number | null }> {
  try {
    await requireTenantContext();
    if (!originQuery?.trim() || !destinationQuery?.trim()) {
      return { km: null };
    }
    const km = await computeRoadDistanceKm(originQuery, destinationQuery);
    return { km };
  } catch {
    return { km: null };
  }
}

/** Empty optional inputs arrive as "" in FormData, not absent — normalize to undefined. */
function optionalFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Shared by both creation actions — see the DangerousGoodsFields component for the hidden-input encoding. */
function dangerousGoodsFieldsFromForm(formData: FormData) {
  return {
    isDangerousGoods: formData.get("isDangerousGoods") === "true",
    adrClass: optionalFormString(formData, "adrClass"),
    requiresColdChain: formData.get("requiresColdChain") === "true",
    temperatureMinC: optionalFormString(formData, "temperatureMinC"),
    temperatureMaxC: optionalFormString(formData, "temperatureMaxC"),
  };
}

export async function createShipmentAction(
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  let shipmentId: string;
  try {
    const ctx = await requireTenantContext();
    const shipment = await shipmentService.createShipment(ctx, {
      customerCompanyId: formData.get("customerCompanyId"),
      transportMode: optionalFormString(formData, "transportMode"),
      loadType: optionalFormString(formData, "loadType"),
      carrierName: optionalFormString(formData, "carrierName"),
      bookingNumber: optionalFormString(formData, "bookingNumber"),
      containerNumber: optionalFormString(formData, "containerNumber"),
      vesselName: optionalFormString(formData, "vesselName"),
      airwaybillNumber: optionalFormString(formData, "airwaybillNumber"),
      flightNumber: optionalFormString(formData, "flightNumber"),
      originAddress: formData.get("originAddress"),
      destinationAddress: formData.get("destinationAddress"),
      distanceKm: formData.get("distanceKm"),
      tonnage: formData.get("tonnage"),
      cargoDescription: optionalFormString(formData, "cargoDescription"),
      ...dangerousGoodsFieldsFromForm(formData),
    });
    shipmentId = shipment.id;
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath("/shipments");
  revalidatePath("/assign");
  revalidatePath("/dashboard");
  redirect(`/shipments/${shipmentId}`);
}

export async function createShipmentRequestAction(
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  let shipmentId: string;
  try {
    const ctx = await requireTenantContext();
    const shipment = await shipmentService.createShipmentRequest(ctx, {
      supplierCompanyId: optionalFormString(formData, "supplierCompanyId"),
      originAddress: formData.get("originAddress"),
      destinationAddress: formData.get("destinationAddress"),
      distanceKm: formData.get("distanceKm"),
      tonnage: formData.get("tonnage"),
      cargoDescription: optionalFormString(formData, "cargoDescription"),
      documentTrackingNumber: optionalFormString(
        formData,
        "documentTrackingNumber"
      ),
      originMapsUrl: optionalFormString(formData, "originMapsUrl"),
      destinationMapsUrl: optionalFormString(formData, "destinationMapsUrl"),
      destinationProvince: optionalFormString(formData, "destinationProvince"),
      destinationDistrict: optionalFormString(formData, "destinationDistrict"),
      latestLoadingAt: optionalFormString(formData, "latestLoadingAt"),
      ...dangerousGoodsFieldsFromForm(formData),
    });
    shipmentId = shipment.id;
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath("/shipments");
  revalidatePath("/assign");
  revalidatePath("/dashboard");
  redirect(`/shipments/${shipmentId}`);
}

/**
 * M1: one row of the Excel-like "Araç Çağır" grid. The client resolves its
 * dropdown picks (warehouse/cari) into final origin/destination strings, so
 * the server just validates and creates. An empty supplierCompanyId means
 * "Pazara Aç" (marketplace); a blank distanceKm is auto-computed per row.
 */
export type ShipmentRequestRow = {
  supplierCompanyId?: string;
  // Targeted "davet": suppliers invited to bid (only when no direct supplier).
  invitedSupplierIds?: string[];
  // Multimodal: "ROAD" | "SEA" | "AIR" (string so it serializes across the
  // server-action boundary); omitted defaults to ROAD server-side.
  transportMode?: string;
  loadType?: string;
  carrierName?: string;
  bookingNumber?: string;
  containerNumber?: string;
  vesselName?: string;
  airwaybillNumber?: string;
  flightNumber?: string;
  originAddress: string;
  originMapsUrl?: string;
  destinationAddress: string;
  destinationMapsUrl?: string;
  destinationProvince?: string;
  destinationDistrict?: string;
  tonnage: string;
  distanceKm?: string;
  latestLoadingAt?: string;
  // Spot bidding deadline (only used when opened to the market).
  biddingDeadline?: string;
  cargoDescription?: string;
  documentTrackingNumber?: string;
  isDangerousGoods?: boolean;
  adrClass?: string;
  requiresColdChain?: boolean;
};

export type BulkRequestResult = {
  created: number;
  errors: { row: number; message: string }[];
};

/**
 * M1: create one shipment request per grid row, collecting per-row errors
 * instead of failing the whole batch (same spirit as the old Excel import).
 * Blank km is auto-computed per row (best-effort). Stays on the page (no
 * redirect) so the grid can show the created/skipped summary.
 */
export async function createShipmentRequestsAction(
  rows: ShipmentRequestRow[]
): Promise<{ error: string } | BulkRequestResult> {
  let ctx;
  try {
    ctx = await requireTenantContext();
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }

  const errors: { row: number; message: string }[] = [];
  let created = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNo = i + 1;
    try {
      let distanceKm = row.distanceKm?.trim() || "";
      const parsed = Number(distanceKm.replace(",", "."));
      if (!distanceKm || Number.isNaN(parsed) || parsed <= 0) {
        const destQuery =
          row.destinationProvince && row.destinationDistrict
            ? `${row.destinationDistrict} ${row.destinationProvince}`
            : row.destinationAddress;
        const auto = await computeRoadDistanceKm(row.originAddress, destQuery);
        if (auto == null) {
          errors.push({
            row: rowNo,
            message: "Mesafe otomatik hesaplanamadı — 'Mesafe (km)' girin.",
          });
          continue;
        }
        distanceKm = String(auto);
      }

      await shipmentService.createShipmentRequest(ctx, {
        supplierCompanyId: row.supplierCompanyId || undefined,
        invitedSupplierIds:
          row.invitedSupplierIds && row.invitedSupplierIds.length > 0
            ? row.invitedSupplierIds
            : undefined,
        transportMode: row.transportMode || undefined,
        loadType: row.loadType || undefined,
        carrierName: row.carrierName || undefined,
        bookingNumber: row.bookingNumber || undefined,
        containerNumber: row.containerNumber || undefined,
        vesselName: row.vesselName || undefined,
        airwaybillNumber: row.airwaybillNumber || undefined,
        flightNumber: row.flightNumber || undefined,
        originAddress: row.originAddress,
        originMapsUrl: row.originMapsUrl || undefined,
        destinationAddress: row.destinationAddress,
        destinationMapsUrl: row.destinationMapsUrl || undefined,
        destinationProvince: row.destinationProvince || undefined,
        destinationDistrict: row.destinationDistrict || undefined,
        distanceKm,
        tonnage: row.tonnage,
        latestLoadingAt: row.latestLoadingAt || undefined,
        // Only send a deadline for marketplace rows (no supplier chosen).
        biddingDeadline: row.supplierCompanyId
          ? undefined
          : row.biddingDeadline || undefined,
        cargoDescription: row.cargoDescription || undefined,
        documentTrackingNumber: row.documentTrackingNumber || undefined,
        isDangerousGoods: row.isDangerousGoods ?? false,
        adrClass: row.adrClass || undefined,
        requiresColdChain: row.requiresColdChain ?? false,
      });
      created += 1;
    } catch (error) {
      errors.push({ row: rowNo, message: toActionErrorMessage(error) });
    }
  }

  revalidatePath("/shipments");
  revalidatePath("/assign");
  revalidatePath("/dashboard");
  return { created, errors };
}

/**
 * Multimodal: assign a SEA/AIR shipment by recording its carrier + references
 * (no vehicle/driver), moving it PENDING -> ASSIGNED. For a direct request the
 * supplier also proposes a price here; a bid-accepted shipment already has one.
 */
export async function assignCarrierAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    const priceRaw = optionalFormString(formData, "agreedPrice");
    const agreedPrice =
      priceRaw != null ? Number(priceRaw.replace(",", ".")) : undefined;
    const loadTypeRaw = optionalFormString(formData, "loadType");
    await assignCarrierForMode(ctx, {
      shipmentId,
      carrierName: optionalFormString(formData, "carrierName") ?? "",
      bookingNumber: optionalFormString(formData, "bookingNumber"),
      containerNumber: optionalFormString(formData, "containerNumber"),
      vesselName: optionalFormString(formData, "vesselName"),
      airwaybillNumber: optionalFormString(formData, "airwaybillNumber"),
      flightNumber: optionalFormString(formData, "flightNumber"),
      loadType: (loadTypeRaw as LoadType | undefined) || undefined,
      agreedPrice:
        agreedPrice != null && !Number.isNaN(agreedPrice)
          ? agreedPrice
          : undefined,
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/assign");
  revalidatePath("/dashboard");
  return undefined;
}

/** D3: supplier rolls the shipment one step back (driver advanced by mistake). */
export async function revertShipmentStatusAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await revertShipmentStatus(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/vehicles");
  revalidatePath("/dashboard");
  return undefined;
}

/** D1: supplier deletes the uploaded stamped waybill (before completion). */
export async function deleteWaybillAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.deleteWaybill(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

/** G3: supplier uploads the stamped waybill themselves (driver has no login). */
export async function uploadWaybillSupplierAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    const raw = formData.get("photo");
    await shipmentService.uploadWaybillAsSupplier(
      ctx,
      shipmentId,
      raw instanceof File ? raw : undefined
    );
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

/** G3: supplier confirms the driver-uploaded stamped waybill (irsaliye). */
export async function confirmWaybillAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.confirmWaybill(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

/** Teslimde fark/hasar notu — alıcı (müşteri veya nakliyeci) kaydeder/günceller. */
export async function recordDeliveryDiscrepancyAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    const note = formData.get("note");
    await shipmentService.recordDeliveryDiscrepancy(
      ctx,
      shipmentId,
      typeof note === "string" ? note : ""
    );
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/dashboard");
  return undefined;
}

export type LiveLinkResult = { url: string } | { error: string };

/** N5: mint-or-reuse the shipment's live-tracking token and return its public URL. */
export async function getLiveTrackingLinkAction(
  shipmentId: string
): Promise<LiveLinkResult> {
  try {
    const ctx = await requireTenantContext();
    const token = await shipmentService.ensureTrackingToken(ctx, shipmentId);
    const { getRequestOrigin } = await import("@/lib/request-origin");
    const origin = await getRequestOrigin();
    return { url: `${origin}/canli/${token}` };
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
}

/** N4: set or clear the "en geç yükleme saati" (either party). */
export async function setLatestLoadingAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.setLatestLoading(ctx, shipmentId, {
      latestLoadingAt: formData.get("latestLoadingAt"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

export async function markLoadReadyAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.markLoadReady(ctx, shipmentId, {
      pickupGateInfo: formData.get("pickupGateInfo"),
      pickupMapsUrl: optionalFormString(formData, "pickupMapsUrl"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/dashboard");
  return undefined;
}

/**
 * The "sefer üzerinden" reservation flow: unlike the general dock calendar's
 * click-a-cell form, plate/driver/vehicleType are never collected here —
 * they come straight from this shipment's own already-assigned vehicle and
 * driver (see dock-reservation-dialog.tsx), so the payload only carries
 * what the customer actually chooses (dock, date, time, reason).
 */
export async function createDockReservationForShipmentAction(
  shipmentId: string,
  dockId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    const raw = formData.get("payload");
    const payload = typeof raw === "string" ? JSON.parse(raw) : {};
    await dockReservationService.createReservation(ctx, dockId, {
      ...payload,
      shipmentId,
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

/** D5: customer opens the dock calendar to the shipment's driver. */
export async function enableDriverDockSelectionAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await dockReservationService.enableDriverDockSelection(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

/** D5: customer withdraws the calendar before the driver has picked. */
export async function withdrawDriverDockSelectionAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await dockReservationService.withdrawDriverDockSelection(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

/** D5: customer approves the driver's requested slot (REQUESTED -> CREATED). */
export async function approveDriverReservationAction(
  shipmentId: string,
  reservationId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await dockReservationService.approveDriverReservation(ctx, reservationId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

/** D5: customer rejects the driver's requested slot (REQUESTED -> CANCELLED). */
export async function rejectDriverReservationAction(
  shipmentId: string,
  reservationId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await dockReservationService.rejectDriverReservation(ctx, reservationId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

export async function setPickupEtaAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.setPickupEta(ctx, shipmentId, {
      estimatedPickupArrivalAt: formData.get("estimatedPickupArrivalAt"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

export async function approvePriceAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.approvePrice(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

export async function proposePriceAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.proposePrice(ctx, shipmentId, {
      amount: formData.get("amount"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

export async function rejectPriceAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await shipmentService.rejectPrice(ctx, shipmentId, {
      counterAmount: optionalFormString(formData, "counterAmount"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  return undefined;
}

export async function advanceShipmentStatusAction(
  shipmentId: string,
  targetStatus: ShipmentStatus
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await advanceShipmentStatus(ctx, { shipmentId, targetStatus });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/vehicles");
  revalidatePath("/drivers");
  revalidatePath("/dashboard");
  return undefined;
}

export async function cancelShipmentAction(
  shipmentId: string
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await cancelShipment(ctx, shipmentId);
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/vehicles");
  revalidatePath("/drivers");
  revalidatePath("/dashboard");
  return undefined;
}

export async function rateShipmentAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await ratingService.rateShipment(ctx, shipmentId, {
      score: formData.get("score"),
      comment: optionalFormString(formData, "comment"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  return undefined;
}

export async function resolveShipmentIncidentAsDispatcherAction(
  shipmentId: string,
  _prevState: ShipmentFormState,
  formData: FormData
): Promise<ShipmentFormState> {
  try {
    const ctx = await requireTenantContext();
    await resolveShipmentIncidentAsDispatcher(ctx, {
      shipmentId,
      resolutionNote: optionalFormString(formData, "resolutionNote"),
    });
  } catch (error) {
    return { error: toActionErrorMessage(error) };
  }
  revalidatePath(`/shipments/${shipmentId}`);
  revalidatePath("/shipments");
  revalidatePath("/driver");
  return undefined;
}
