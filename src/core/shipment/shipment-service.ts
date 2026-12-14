import { prisma } from "@/lib/db";
import { requireCompanyType } from "@/core/shared/authorization";
import type { TenantContext } from "@/core/shared/tenant-context";
import type { DriverContext } from "@/core/shared/driver-context";
import { NotFoundError, ValidationError } from "@/core/shared/errors";
import * as shipmentRepository from "@/core/shipment/shipment-repository";
import * as marketplaceRepository from "@/core/marketplace/marketplace-repository";
import * as companyRepository from "@/core/company/company-repository";
import * as driverRepository from "@/core/driver/driver-repository";
import * as notificationService from "@/core/notification/notification-service";
import { getShipmentProgressPercent } from "@/core/shipment/shipment-transitions";
import { findContractPrice } from "@/core/contract/contract-service";
import { saveUploadedPhoto } from "@/lib/file-storage";
import { generateSecureToken } from "@/lib/tokens";
import { z } from "zod";
import {
  loadReadyInputSchema,
  pickupEtaInputSchema,
  priceProposalInputSchema,
  priceRejectionInputSchema,
  shipmentInputSchema,
  shipmentRequestInputSchema,
} from "@/lib/validation/shipment";
import {
  CompanyStatus,
  CompanyType,
  ShipmentStatus,
} from "@/generated/prisma/client";

export async function listShipments(ctx: TenantContext) {
  return shipmentRepository.listShipmentsForTenant(ctx);
}

/** Picker source for linking a dock reservation to one of the customer's own shipments — see dock-reservation-service.ts. */
export async function listAssignableShipmentsForDockReservation(
  ctx: TenantContext
) {
  requireCompanyType(ctx, CompanyType.CUSTOMER);
  return shipmentRepository.listAssignableShipmentsForDockReservation(ctx);
}

/** No requireCompanyType-style guard needed — DriverContext is only ever obtainable via requireDriverContext(). */
export async function listActiveShipmentsForDriver(driverCtx: DriverContext) {
  return shipmentRepository.listActiveShipmentsForDriver(driverCtx.driverId);
}

export async function getShipment(ctx: TenantContext, shipmentId: string) {
  const shipment = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  return shipment;
}

const DELIVERY_DISCREPANCY_NOTE_MAX = 1000;

/**
 * Teslimde fark/hasar notu (SAP TM freight order discrepancy). The receiving
 * party — customer or supplier, whichever is on the shipment — records a
 * free-text discrepancy (eksik/hasarlı/fazla teslimat) once the vehicle is at
 * the delivery point or the shipment is completed. An empty note clears a
 * previously recorded one. getShipmentForTenant scopes the shipment to the
 * acting company (customer OR supplier side), so a stranger can't touch it.
 */
export async function recordDeliveryDiscrepancy(
  ctx: TenantContext,
  shipmentId: string,
  rawNote: string
) {
  const shipment = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (
    shipment.status !== ShipmentStatus.AT_DELIVERY_POINT &&
    shipment.status !== ShipmentStatus.COMPLETED
  ) {
    throw new ValidationError(
      "Tutarsızlık notu yalnızca teslimat noktasına varıldığında veya sefer tamamlandıktan sonra girilebilir."
    );
  }
  const note = rawNote.trim();
  if (note.length > DELIVERY_DISCREPANCY_NOTE_MAX) {
    throw new ValidationError(
      `Not en fazla ${DELIVERY_DISCREPANCY_NOTE_MAX} karakter olabilir.`
    );
  }
  const clearing = note.length === 0;
  await prisma.shipment.update({
    where: { id: shipment.id },
    data: {
      deliveryDiscrepancyNote: clearing ? null : note,
      deliveryDiscrepancyAt: clearing ? null : new Date(),
      deliveryDiscrepancyByUserId: clearing ? null : ctx.userId,
    },
  });
}

export type TrackingShipment = {
  id: string;
  trackingNumber: number;
  status: ShipmentStatus;
  progress: number;
  origin: string;
  destination: string;
  lat: number | null;
  lng: number | null;
  lastLocationAt: Date | null;
  driverName: string | null;
  vehiclePlate: string | null;
  otherParty: string;
  updatedAt: Date;
};

/**
 * Flattened, client-serializable list for the dashboard live-tracking board —
 * both roles. lat/lng are null until the driver shares a location; otherParty
 * is whichever company the viewer isn't (customer sees the supplier, and vice
 * versa). progress mirrors the same helper the detail/activity bars use.
 */
export async function getActiveShipmentsForTracking(
  ctx: TenantContext
): Promise<TrackingShipment[]> {
  const rows =
    await shipmentRepository.listActiveShipmentsWithLocationForTenant(ctx);
  const isSupplier = ctx.companyType === CompanyType.SUPPLIER;
  return rows.map((row) => ({
    id: row.id,
    trackingNumber: row.trackingNumber,
    status: row.status,
    progress: getShipmentProgressPercent(row.status),
    origin: row.originAddress,
    destination: row.destinationAddress,
    lat: row.lastKnownLat ? row.lastKnownLat.toNumber() : null,
    lng: row.lastKnownLng ? row.lastKnownLng.toNumber() : null,
    lastLocationAt: row.lastLocationAt,
    driverName: row.driver?.fullName ?? null,
    vehiclePlate: row.vehicle?.plate ?? null,
    otherParty:
      (isSupplier ? row.customerCompany?.name : row.supplierCompany?.name) ??
      "—",
    updatedAt: row.updatedAt,
  }));
}

/** Callers should only call this when shipment.hasOpenIncident is true. */
export async function getOpenIncident(ctx: TenantContext, shipmentId: string) {
  return shipmentRepository.getOpenShipmentIncidentForTenant(ctx, shipmentId);
}

/**
 * Only call this with a shipmentId already confirmed to belong to the
 * caller's tenant — see the no-tenant-filter note on
 * getShipmentDeparturePhoto in shipment-repository.ts.
 */
export async function getDeparturePhoto(shipmentId: string) {
  return shipmentRepository.getShipmentDeparturePhoto(shipmentId);
}

/** Same no-tenant-filter caveat as getDeparturePhoto above. */
export async function getDeliveryPhoto(shipmentId: string) {
  return shipmentRepository.getShipmentDeliveryPhoto(shipmentId);
}

/** Same no-tenant-filter caveat as getDeparturePhoto above. */
export async function getStatusHistory(shipmentId: string) {
  return shipmentRepository.getShipmentStatusHistory(shipmentId);
}

async function resolveCounterparty(
  companyId: string,
  expectedType: CompanyType,
  errorMessage: string,
  callerIsDemo: boolean
) {
  const company = await companyRepository.getCompanyById(companyId);
  if (
    !company ||
    company.type !== expectedType ||
    company.status !== CompanyStatus.ACTIVE ||
    // Realm guard: a real tenant can never transact with a demo company and
    // vice versa, even if a counterparty id is supplied directly (bypassing
    // the realm-scoped picker). Keeps the sandbox isolated end to end.
    company.isDemo !== callerIsDemo
  ) {
    throw new ValidationError(errorMessage);
  }
  return company;
}

/** Supplier dispatcher creates a shipment, picking an existing customer. */
export async function createShipment(ctx: TenantContext, rawInput: unknown) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const input = shipmentInputSchema.parse(rawInput);

  const customer = await resolveCounterparty(
    input.customerCompanyId,
    CompanyType.CUSTOMER,
    "Geçersiz müşteri firma seçimi.",
    ctx.isDemo
  );

  return shipmentRepository.createShipmentRecord({
    ...input,
    customerCompanyId: customer.id,
    supplierCompanyId: ctx.companyId,
  });
}

/**
 * Customer requests a vehicle ("Araç Çağır"), either picking one specific
 * supplier (notified directly, as before) or leaving `supplierCompanyId`
 * unset to open the shipment to the marketplace (see
 * marketplace-service.ts) — any supplier can then bid on it, and no one
 * gets a targeted notification since there's no specific recipient yet.
 * Symmetric to createShipment above. Notifies the chosen supplier as a
 * best-effort side effect — a notification failure must never fail the
 * shipment request itself (the shipment is the source of truth; a retry
 * after a false failure would create a duplicate request).
 */
export async function createShipmentRequest(
  ctx: TenantContext,
  rawInput: unknown
) {
  requireCompanyType(ctx, CompanyType.CUSTOMER);
  const input = shipmentRequestInputSchema.parse(rawInput);

  const supplier = input.supplierCompanyId
    ? await resolveCounterparty(
        input.supplierCompanyId,
        CompanyType.SUPPLIER,
        "Geçersiz tedarikçi firma seçimi.",
        ctx.isDemo
      )
    : null;

  // G2: for a direct request to a chosen supplier, a matching contract rate
  // fills the price and auto-approves it — no negotiation. Marketplace
  // requests (no supplier) are unaffected. Best-effort: a lookup failure must
  // not block creating the request, it just falls back to the normal flow.
  let contractPricing:
    | { agreedPrice: number; priceProposedBy: CompanyType; priceApprovedAt: Date }
    | undefined;
  if (supplier) {
    try {
      const price = await findContractPrice(prisma, supplier.id, ctx.companyId, {
        destinationProvince: input.destinationProvince ?? null,
        destinationDistrict: input.destinationDistrict ?? null,
        distanceKm: input.distanceKm,
        tonnage: input.tonnage,
      });
      if (price != null && price > 0) {
        contractPricing = {
          agreedPrice: price,
          priceProposedBy: CompanyType.SUPPLIER,
          priceApprovedAt: new Date(),
        };
      }
    } catch (error) {
      console.error("Sözleşme fiyatı hesaplanamadı:", error);
    }
  }

  // invitedSupplierIds isn't a Shipment column — strip it before persisting.
  const { invitedSupplierIds, ...shipmentInput } = input;
  // Targeted "davet": opened to a chosen set of suppliers (only when no direct
  // supplier was picked). Open market otherwise.
  const inviteOnly =
    !supplier &&
    Array.isArray(invitedSupplierIds) &&
    invitedSupplierIds.length > 0;

  const shipment = await shipmentRepository.createShipmentRecord({
    ...shipmentInput,
    customerCompanyId: ctx.companyId,
    supplierCompanyId: supplier?.id ?? null,
    // Spot/marketplace when no specific supplier was chosen ("Pazara Aç").
    fromMarketplace: !supplier,
    biddingInviteOnly: inviteOnly,
    ...(contractPricing ?? {}),
  });

  if (inviteOnly) {
    try {
      const invited = await marketplaceRepository.createBidInvitations(
        shipment.id,
        invitedSupplierIds,
        ctx.isDemo
      );
      const customerCompany = await companyRepository.getCompanyById(
        ctx.companyId
      );
      await Promise.all(
        invited.map((s) =>
          notificationService.notifyShipmentRequested({
            supplierCompanyId: s.id,
            customerCompanyName: customerCompany?.name ?? "Bir müşteri",
            shipment,
          })
        )
      );
    } catch (error) {
      console.error("Teklif daveti oluşturulamadı:", error);
    }
    return shipment;
  }

  if (!supplier) return shipment;

  try {
    const customerCompany = await companyRepository.getCompanyById(
      ctx.companyId
    );
    await notificationService.notifyShipmentRequested({
      supplierCompanyId: supplier.id,
      customerCompanyName: customerCompany?.name ?? "Bir müşteri",
      shipment,
    });
  } catch (error) {
    console.error("Sefer talebi bildirimi oluşturulamadı:", error);
  }

  return shipment;
}

const latestLoadingSchema = z.object({
  latestLoadingAt: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.coerce.date("Geçerli bir tarih/saat girin.").nullable()
  ),
});

/**
 * N4: set or clear the "en geç yükleme saati". Either side of the shipment
 * (the owning customer or the assigned supplier) may edit it up until the
 * shipment is completed/cancelled — the repository WHERE clause enforces both
 * the ownership (visibility filter) and the terminal-status guard atomically.
 */
export async function setLatestLoading(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  const { latestLoadingAt } = latestLoadingSchema.parse(rawInput);
  const result = await shipmentRepository.setShipmentLatestLoading(
    ctx,
    shipmentId,
    latestLoadingAt
  );
  if (result.count === 0) {
    throw new NotFoundError(
      "Sefer bulunamadı veya en geç yükleme saati güncellenemez."
    );
  }
}

/**
 * N5: return a shareable live-tracking token for the shipment, minting one on
 * first use. Scoped to a party on the shipment. The token backs the public
 * /canli/[token] page (unguessable, unlike the sequential tracking number).
 */
export async function ensureTrackingToken(
  ctx: TenantContext,
  shipmentId: string
): Promise<string> {
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (shipment.trackingToken) return shipment.trackingToken;

  const token = generateSecureToken();
  await shipmentRepository.setShipmentTrackingToken(ctx, shipmentId, token);
  // Re-read in case of a concurrent mint (the WHERE trackingToken:null makes
  // the write a no-op for the loser), so both callers get the winning token.
  const refreshed = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  return refreshed?.trackingToken ?? token;
}

/**
 * G3: the supplier uploads the stamped waybill (irsaliye) themselves — for the
 * common case where the driver has no app login to upload it. Since the
 * supplier uploading IS them vouching for the document, it is auto-confirmed in
 * the same step, so the shipment can be completed without a separate confirm.
 * Supplier-only, own shipment, only at the delivery point.
 */
export async function uploadWaybillAsSupplier(
  ctx: TenantContext,
  shipmentId: string,
  photo?: File
) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const hasRealPhoto = photo instanceof File && photo.size > 0;
  if (!hasRealPhoto) {
    throw new ValidationError(
      "Lütfen kaşeli-imzalı irsaliyenin fotoğrafını ekleyin."
    );
  }
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment || shipment.supplierCompanyId !== ctx.companyId) {
    throw new NotFoundError("Sefer bulunamadı.");
  }
  if (shipment.status !== ShipmentStatus.AT_DELIVERY_POINT) {
    throw new ValidationError(
      "İrsaliye yalnızca teslimat noktasına varıldığında yüklenebilir."
    );
  }
  const photoUrl = await saveUploadedPhoto(photo!, shipment.id);
  await prisma.shipment.updateMany({
    where: { id: shipmentId, supplierCompanyId: ctx.companyId },
    data: {
      waybillPhotoUrl: photoUrl,
      waybillConfirmedAt: new Date(),
      waybillConfirmedByUserId: ctx.userId,
    },
  });
}

/**
 * D1: the supplier removes the uploaded stamped waybill so a wrong/blurred one
 * can be re-uploaded. Only before the shipment is completed. Clears the photo
 * reference and any confirmation; the stored file itself is left (harmless and
 * cheap) and simply overwritten on the next upload.
 */
export async function deleteWaybill(ctx: TenantContext, shipmentId: string) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment || shipment.supplierCompanyId !== ctx.companyId) {
    throw new NotFoundError("Sefer bulunamadı.");
  }
  if (shipment.status === ShipmentStatus.COMPLETED) {
    throw new ValidationError(
      "Tamamlanmış bir seferin irsaliyesi silinemez."
    );
  }
  await prisma.shipment.updateMany({
    where: { id: shipmentId, supplierCompanyId: ctx.companyId },
    data: {
      waybillPhotoUrl: null,
      waybillConfirmedAt: null,
      waybillConfirmedByUserId: null,
    },
  });
}

/**
 * G3: the supplier confirms the driver-uploaded stamped waybill (irsaliye).
 * Required before the shipment can be completed. Supplier-only and scoped to
 * their own shipment; the waybill photo must already exist.
 */
export async function confirmWaybill(ctx: TenantContext, shipmentId: string) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const shipment = await shipmentRepository.getShipmentForTenant(ctx, shipmentId);
  if (!shipment || shipment.supplierCompanyId !== ctx.companyId) {
    throw new NotFoundError("Sefer bulunamadı.");
  }
  if (!shipment.waybillPhotoUrl) {
    throw new ValidationError(
      "Önce şoförün kaşeli-imzalı irsaliyeyi yüklemesi gerekir."
    );
  }
  await prisma.shipment.updateMany({
    where: { id: shipmentId, supplierCompanyId: ctx.companyId },
    data: {
      waybillConfirmedAt: new Date(),
      waybillConfirmedByUserId: ctx.userId,
    },
  });
}

/**
 * Customer confirms cargo is ready to load ("Yük Hazır, Aracı Gönder"),
 * providing the exact gate/ramp info and (optionally) a Google Maps link.
 * Re-submittable while still ASSIGNED — a mistyped link would otherwise need
 * a phone call to fix, defeating the point of this feature — so this
 * overwrites rather than locks after the first call. Notifies the supplier
 * as a best-effort side effect, same rationale as createShipmentRequest.
 */
export async function markLoadReady(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  requireCompanyType(ctx, CompanyType.CUSTOMER);
  const input = loadReadyInputSchema.parse(rawInput);

  const shipment = await shipmentRepository.getShipmentOwnedByCustomer(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (shipment.status !== ShipmentStatus.ASSIGNED) {
    throw new ValidationError(
      "Yük hazır bildirimi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce gönderilebilir."
    );
  }

  const result = await shipmentRepository.markShipmentLoadReady(
    shipmentId,
    input
  );
  if (result.count === 0) {
    // Lost the race against a concurrent status change (e.g. the supplier
    // just clicked "Araç Parktan Çıktı") between the check above and here.
    throw new ValidationError(
      "Yük hazır bildirimi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce gönderilebilir."
    );
  }

  const updated = await shipmentRepository.getShipmentOwnedByCustomer(
    ctx,
    shipmentId
  );
  if (!updated) throw new NotFoundError("Sefer bulunamadı.");

  try {
    await notificationService.notifyLoadReady({
      // ASSIGNED is only reachable via assignVehicleAndDriver, which always
      // scopes the shipment to the acting supplier's own companyId — so a
      // shipment confirmed ASSIGNED above is guaranteed to have one.
      supplierCompanyId: updated.supplierCompanyId!,
      customerCompanyName: updated.customerCompany.name,
      shipment: updated,
    });
  } catch (error) {
    console.error("Yük hazır bildirimi oluşturulamadı:", error);
  }

  try {
    // Same ASSIGNED-only-reachable-via-assignVehicleAndDriver guarantee as
    // supplierCompanyId above — driverId is always set here too.
    const driver = await driverRepository.getDriverContactById(
      updated.driverId!
    );
    await notificationService.notifyDriverLoadReady({
      driverEmail: driver?.email ?? null,
      driverFullName: driver?.fullName ?? "Şoför",
      shipment: updated,
    });
  } catch (error) {
    console.error("Şoföre yükleme bildirimi e-postası gönderilemedi:", error);
  }

  return updated;
}

/**
 * Supplier sets/updates their own estimate of when the vehicle will reach
 * the pickup point. No notification hook — this is informational, plainly
 * visible on the shipment detail page to whichever side is looking, not a
 * "needs attention now" event like the three email-hooked notifications.
 */
export async function setPickupEta(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  requireCompanyType(ctx, CompanyType.SUPPLIER);
  const input = pickupEtaInputSchema.parse(rawInput);

  const result = await shipmentRepository.setShipmentPickupEta(
    shipmentId,
    ctx.companyId,
    input.estimatedPickupArrivalAt
  );
  if (result.count === 0) {
    throw new ValidationError(
      "Tahmini varış saati yalnızca araç atandıktan sonra ve yükleme noktasına varmadan önce girilebilir."
    );
  }

  return shipmentRepository.getShipmentForTenant(ctx, shipmentId);
}

/**
 * Accepts whichever price is currently on the table ("uygundur") — usable
 * by either side, but never by whoever put that price there themselves
 * (see the priceProposedBy check below). Idempotent on a second call once
 * already approved (avoids a scary error on a double click) rather than
 * re-throwing or re-notifying. Restricted to ASSIGNED, same rationale and
 * atomic guard as markLoadReady — approving after the vehicle has already
 * departed wouldn't serve the gate this exists for (see the
 * HEADING_TO_PICKUP guard in shipment-status.ts).
 */
export async function approvePrice(ctx: TenantContext, shipmentId: string) {
  const shipment = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (shipment.agreedPrice === null) {
    throw new ValidationError("Onaylanacak bir nakliye fiyatı bulunmuyor.");
  }
  if (shipment.priceApprovedAt) return shipment;
  if (shipment.priceProposedBy === ctx.companyType) {
    throw new ValidationError(
      "Kendi teklif ettiğiniz fiyatı onaylayamazsınız."
    );
  }
  if (shipment.status !== ShipmentStatus.ASSIGNED) {
    throw new ValidationError(
      "Fiyat onayı yalnızca araç atandıktan sonra ve araç yola çıkmadan önce yapılabilir."
    );
  }

  const result = await shipmentRepository.approveShipmentPrice(shipmentId);
  if (result.count === 0) {
    // Lost the race against a concurrent HEADING_TO_PICKUP transition (or
    // a concurrent counter-offer) between the check above and here.
    throw new ValidationError(
      "Fiyat onayı yalnızca araç atandıktan sonra ve araç yola çıkmadan önce yapılabilir."
    );
  }

  const updated = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!updated) throw new NotFoundError("Sefer bulunamadı.");

  try {
    const isCustomerApproving = ctx.companyType === CompanyType.CUSTOMER;
    await notificationService.notifyPriceApproved({
      recipientCompanyId: isCustomerApproving
        ? updated.supplierCompanyId!
        : updated.customerCompanyId,
      recipientRole: isCustomerApproving ? "SUPPLIER" : "CUSTOMER",
      accepterCompanyName: isCustomerApproving
        ? updated.customerCompany.name
        : (updated.supplierCompany?.name ?? "Tedarikçi"),
      shipment: updated,
    });
  } catch (error) {
    console.error("Fiyat onayı bildirimi oluşturulamadı:", error);
  }

  return updated;
}

/**
 * Puts a new price on the table — either a fresh counter-offer or a
 * self-revision of one's own still-pending offer (e.g. fixing a typo
 * before the other side has responded; no restriction against it, since
 * it can't be abused to dodge the priceProposedBy approval check above).
 * Usable by either side any time before final approval. Backs both the
 * standalone "Yeni Fiyat Öner" action and rejectPrice's optional
 * counterAmount below.
 */
export async function proposePrice(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  const input = priceProposalInputSchema.parse(rawInput);

  const shipment = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (shipment.priceApprovedAt) {
    throw new ValidationError("Fiyat zaten onaylandı, yeni teklif girilemez.");
  }
  if (shipment.status !== ShipmentStatus.ASSIGNED) {
    throw new ValidationError(
      "Fiyat teklifi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce girilebilir."
    );
  }

  const result = await shipmentRepository.proposeShipmentPrice(
    ctx,
    shipmentId,
    ctx.companyType,
    input.amount
  );
  if (result.count === 0) {
    throw new ValidationError(
      "Fiyat teklifi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce girilebilir."
    );
  }

  const updated = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!updated) throw new NotFoundError("Sefer bulunamadı.");

  try {
    const isCustomerProposing = ctx.companyType === CompanyType.CUSTOMER;
    await notificationService.notifyPriceProposed({
      recipientCompanyId: isCustomerProposing
        ? updated.supplierCompanyId!
        : updated.customerCompanyId,
      proposerCompanyName: isCustomerProposing
        ? updated.customerCompany.name
        : (updated.supplierCompany?.name ?? "Tedarikçi"),
      amount: input.amount,
      shipment: updated,
    });
  } catch (error) {
    console.error("Fiyat teklifi bildirimi oluşturulamadı:", error);
  }

  return updated;
}

/**
 * The receiving side rejects the current price. With a counterAmount this
 * is really just a new proposal attributed to the rejecting side (delegates
 * to proposePrice); without one it's a bare "no" — priceRejectedAt is set
 * and the ball stays with the original proposer to call proposePrice
 * themselves with a different number.
 */
export async function rejectPrice(
  ctx: TenantContext,
  shipmentId: string,
  rawInput: unknown
) {
  const input = priceRejectionInputSchema.parse(rawInput);

  const shipment = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!shipment) throw new NotFoundError("Sefer bulunamadı.");
  if (shipment.agreedPrice === null) {
    throw new ValidationError("Reddedilecek bir nakliye fiyatı bulunmuyor.");
  }
  if (shipment.priceApprovedAt) {
    throw new ValidationError("Fiyat zaten onaylandı, reddedilemez.");
  }
  if (shipment.priceProposedBy === ctx.companyType) {
    throw new ValidationError("Kendi teklif ettiğiniz fiyatı reddedemezsiniz.");
  }

  if (input.counterAmount !== undefined) {
    return proposePrice(ctx, shipmentId, { amount: input.counterAmount });
  }

  if (shipment.status !== ShipmentStatus.ASSIGNED) {
    throw new ValidationError(
      "Fiyat reddi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce yapılabilir."
    );
  }

  const result = await shipmentRepository.rejectShipmentPrice(ctx, shipmentId);
  if (result.count === 0) {
    throw new ValidationError(
      "Fiyat reddi yalnızca araç atandıktan sonra ve araç yola çıkmadan önce yapılabilir."
    );
  }

  const updated = await shipmentRepository.getShipmentForTenant(
    ctx,
    shipmentId
  );
  if (!updated) throw new NotFoundError("Sefer bulunamadı.");

  try {
    const isCustomerRejecting = ctx.companyType === CompanyType.CUSTOMER;
    await notificationService.notifyPriceRejected({
      recipientCompanyId: isCustomerRejecting
        ? updated.supplierCompanyId!
        : updated.customerCompanyId,
      rejecterCompanyName: isCustomerRejecting
        ? updated.customerCompany.name
        : (updated.supplierCompany?.name ?? "Tedarikçi"),
      shipment: updated,
    });
  } catch (error) {
    console.error("Fiyat reddi bildirimi oluşturulamadı:", error);
  }

  return updated;
}
