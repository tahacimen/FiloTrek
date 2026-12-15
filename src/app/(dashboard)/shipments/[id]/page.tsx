import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FileText,
  MapPinned,
  Navigation,
  Package,
  Truck,
  User,
} from "lucide-react";

import {
  getDeliveryPhoto,
  getDeparturePhoto,
  getOpenIncident,
  getShipment,
  getStatusHistory,
} from "@/core/shipment/shipment-service";
import { getActiveReservationForShipment } from "@/core/warehouse/dock-reservation-service";
import { getCustomsForShipment } from "@/core/customs/customs-service";
import { listWarehouses } from "@/core/warehouse/warehouse-service";
import { requireTenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
import { Badge } from "@/components/ui/badge";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  statusBadgeVariant,
  vehicleBedTypeLabels,
  vehicleTypeLabels,
} from "@/lib/labels";
import {
  loadTypeLabels,
  MODE_FIELD_LABELS,
  modeFields,
  shipmentStatusLabel,
  transportModeLabels,
} from "@/lib/transport-mode";
import { Plane, Ship } from "lucide-react";
import { TransportMode } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/format";
import { ShipmentStatusActions } from "@/app/(dashboard)/shipments/[id]/shipment-status-actions";
import { CarrierAssignCard } from "@/app/(dashboard)/shipments/[id]/carrier-assign-card";
import { LoadReadyCard } from "@/app/(dashboard)/shipments/[id]/load-ready-card";
import { PickupEtaCard } from "@/app/(dashboard)/shipments/[id]/pickup-eta-card";
import { PriceApprovalCard } from "@/app/(dashboard)/shipments/[id]/price-approval-card";
import { PaymentCard } from "@/app/(dashboard)/shipments/[id]/payment-card";
import { IncidentCard } from "@/app/(dashboard)/shipments/[id]/incident-card";
import { StatusTimelineCard } from "@/app/(dashboard)/shipments/[id]/status-timeline-card";
import { DockReservationCard } from "@/app/(dashboard)/shipments/[id]/dock-reservation-card";
import { NotifyDriverCard } from "@/app/(dashboard)/shipments/[id]/notify-driver-card";
import { LatestLoadingCard } from "@/app/(dashboard)/shipments/[id]/latest-loading-card";
import { LiveShareCard } from "@/app/(dashboard)/shipments/[id]/live-share-card";
import { WaybillCard } from "@/app/(dashboard)/shipments/[id]/waybill-card";
import { DeliveryDiscrepancyCard } from "@/app/(dashboard)/shipments/[id]/delivery-discrepancy-card";
import { CustomsCard } from "@/app/(dashboard)/shipments/[id]/customs-card";
import { BidListCard } from "@/app/(dashboard)/shipments/[id]/bid-list-card";
import { RatingCard } from "@/app/(dashboard)/shipments/[id]/rating-card";
import { ShipmentLiveMap } from "@/components/shipment-live-map-loader";
import * as marketplaceService from "@/core/marketplace/marketplace-service";
import * as ratingService from "@/core/rating/rating-service";
import { getSupplierScorecard } from "@/core/scorecard/scorecard-service";
import { calculateShipmentEmissionsKg } from "@/lib/emissions";
import { DockReservationType } from "@/generated/prisma/enums";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

/** Read-only for both roles — there is no edit affordance for this data anywhere. */
function NavigationLink({ url }: { url: string | null }) {
  if (!url) return <>Paylaşılmadı</>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary inline-flex items-center gap-1 underline underline-offset-2"
    >
      <Navigation className="size-3.5" />
      Navigasyonu Başlat
    </a>
  );
}

export default async function ShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireTenantContext();

  let shipment;
  try {
    shipment = await getShipment(ctx, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  // Conditional on the denormalized flag — avoids a pointless query in the
  // common (no open incident) case. getDeparturePhoto/getDeliveryPhoto
  // always run; each is a single indexed lookup and there's no equivalent
  // cheap flag for either. getActiveReservationForShipment is read by BOTH
  // sides (customer manages it, supplier only ever sees it read-only — see
  // the schema comment above Warehouse/DockReservation); listWarehouses is
  // CUSTOMER-only (used to populate the "Rampa Rezervasyonu Yap" dock
  // picker) so it's skipped entirely on the supplier's view of this same
  // page.
  const [
    incident,
    departurePhoto,
    deliveryPhoto,
    statusHistory,
    dockReservation,
    warehouses,
    bids,
    rating,
    customs,
  ] = await Promise.all([
    shipment.hasOpenIncident ? getOpenIncident(ctx, shipment.id) : null,
    getDeparturePhoto(shipment.id),
    getDeliveryPhoto(shipment.id),
    getStatusHistory(shipment.id),
    getActiveReservationForShipment(ctx, shipment.id),
    ctx.companyType === "CUSTOMER" ? listWarehouses(ctx) : Promise.resolve([]),
    ctx.companyType === "CUSTOMER" && shipment.supplierCompanyId === null
      ? marketplaceService.listBidsForShipment(ctx, shipment.id)
      : Promise.resolve([]),
    shipment.status === "COMPLETED"
      ? ratingService.getRatingForShipment(shipment.id)
      : null,
    getCustomsForShipment(ctx, shipment.id),
  ]);

  const bidsWithScorecard = await Promise.all(
    bids.map(async (bid) => ({
      ...bid,
      scorecard: await getSupplierScorecard(bid.supplierCompanyId),
    }))
  );

  const assignableDocks = warehouses.flatMap((warehouse) =>
    warehouse.docks
      .filter((dock) => dock.supportedReservationTypes.includes(DockReservationType.LOADING))
      .map((dock) => ({
        id: dock.id,
        name: dock.name,
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        slotDurationMinutes: dock.slotDurationMinutes,
        workingHours: dock.workingHours,
      }))
  );

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-muted-foreground font-mono text-xs">
            Sevkiyat No: {shipment.trackingNumber}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">
            {shipment.originAddress} → {shipment.destinationAddress}
          </h1>
          <p className="text-muted-foreground text-sm">
            Oluşturulma: {formatDateTime(shipment.createdAt)}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={`/belge/${shipment.id}`} target="_blank">
              <FileText />
              Taşıma Belgesi (PDF)
            </Link>
          </Button>
        </div>
        <div className="flex items-center gap-2">
          {shipment.fromMarketplace && (
            <Badge variant="secondary" className="text-sm">
              Pazaryeri
            </Badge>
          )}
          {shipment.isDangerousGoods && (
            <Badge variant="destructive" className="text-sm">
              Tehlikeli Madde
            </Badge>
          )}
          {shipment.requiresColdChain && (
            <Badge variant="outline" className="text-sm">
              Soğuk Zincir
            </Badge>
          )}
          {shipment.hasOpenIncident && (
            <Badge variant="destructive" className="text-sm">
              Arıza
            </Badge>
          )}
          {shipment.transportMode === TransportMode.SEA && (
            <Badge variant="outline" className="gap-1 text-sm">
              <Ship className="size-3.5" />
              {transportModeLabels[TransportMode.SEA]}
            </Badge>
          )}
          {shipment.transportMode === TransportMode.AIR && (
            <Badge variant="outline" className="gap-1 text-sm">
              <Plane className="size-3.5" />
              {transportModeLabels[TransportMode.AIR]}
            </Badge>
          )}
          <StatusChip
            variant={statusBadgeVariant[shipment.status]}
            className="text-sm"
            data-testid="shipment-status-badge"
          >
            {shipmentStatusLabel(
              shipment.transportMode,
              shipment.status,
              ctx.companyType
            )}
          </StatusChip>
        </div>
      </div>

      {ctx.companyType === "SUPPLIER" && (
        <ShipmentStatusActions
          shipmentId={shipment.id}
          status={shipment.status}
          transportMode={shipment.transportMode}
        />
      )}

      {ctx.companyType === "SUPPLIER" &&
        shipment.status === "PENDING" &&
        shipment.transportMode !== TransportMode.ROAD && (
          <CarrierAssignCard
            shipmentId={shipment.id}
            mode={shipment.transportMode}
            priceAlreadyAgreed={shipment.agreedPrice != null}
          />
        )}

      <NotifyDriverCard
        shipmentId={shipment.id}
        companyType={ctx.companyType}
        hasDriver={shipment.driver != null}
        priceApproved={shipment.priceApprovedAt != null}
        status={shipment.status}
      />

      <StatusTimelineCard
        status={shipment.status}
        createdAt={shipment.createdAt}
        companyType={ctx.companyType}
        history={statusHistory}
      />

      <IncidentCard
        shipmentId={shipment.id}
        companyType={ctx.companyType}
        incident={incident}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPinned className="text-muted-foreground size-4" />
              Rota Bilgisi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative flex flex-col gap-5 pl-1">
              <div
                className="absolute top-2 bottom-2 left-[5px] z-0 w-px"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, var(--color-border) 0 4px, transparent 4px 8px)",
                }}
              />
              <div className="relative flex gap-3">
                <span className="bg-primary relative z-10 mt-1 size-2.5 shrink-0 rounded-full" />
                <div>
                  <p className="text-muted-foreground text-xs">Çıkış Noktası</p>
                  <p className="text-sm font-medium">{shipment.originAddress}</p>
                </div>
              </div>
              <div className="relative flex gap-3">
                <span className="bg-accent-blue relative z-10 mt-1 size-2.5 shrink-0 rounded-full" />
                <div>
                  <p className="text-muted-foreground text-xs">Varış Noktası</p>
                  <p className="text-sm font-medium">
                    {shipment.destinationAddress}
                  </p>
                </div>
              </div>
            </div>
            <Separator className="my-4" />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Toplam Mesafe</span>
              <span className="font-semibold">
                ~{shipment.distanceKm.toString()} km
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Müşteri</span>
              <span className="font-medium">{shipment.customerCompany.name}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Tedarikçi</span>
              <span className="font-medium">
                {shipment.supplierCompany?.name ?? "Henüz atanmadı"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="text-muted-foreground size-4" />
              Yük Detayları
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Field label="Tonaj" value={`${shipment.tonnage.toString()} ton`} />
            <Field
              label="Belge Takip Numarası"
              value={shipment.documentTrackingNumber ?? "Girilmedi"}
            />
            {shipment.vehicle && (
              <Field
                label="Tahmini CO2 Emisyonu"
                value={`${calculateShipmentEmissionsKg(
                  shipment.distanceKm.toNumber(),
                  shipment.tonnage.toNumber(),
                  shipment.vehicle.vehicleType
                ).toLocaleString("tr-TR", { maximumFractionDigits: 0 })} kg`}
              />
            )}
            {shipment.isDangerousGoods && (
              <Field label="ADR Sınıfı" value={shipment.adrClass ?? "Belirtilmedi"} />
            )}
            {shipment.requiresColdChain &&
              (shipment.temperatureMinC != null || shipment.temperatureMaxC != null) && (
                <Field
                  label="Sıcaklık Aralığı"
                  value={`${shipment.temperatureMinC?.toString() ?? "?"}°C — ${shipment.temperatureMaxC?.toString() ?? "?"}°C`}
                />
              )}
            {shipment.cargoDescription && (
              <div className="col-span-full">
                <Field label="Yük Açıklaması" value={shipment.cargoDescription} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {ctx.companyType === "CUSTOMER" && shipment.supplierCompanyId === null && (
        <BidListCard
          shipmentId={shipment.id}
          bids={bidsWithScorecard.map((bid) => ({
            id: bid.id,
            price: bid.price.toNumber(),
            message: bid.message,
            transitDays: bid.transitDays,
            validUntil: bid.validUntil
              ? new Date(bid.validUntil).toISOString()
              : null,
            supplierCompany: bid.supplierCompany,
            scorecard: bid.scorecard,
          }))}
          biddingDeadline={
            shipment.biddingDeadline
              ? new Date(shipment.biddingDeadline).toISOString()
              : null
          }
        />
      )}

      {(shipment.originMapsUrl || shipment.destinationMapsUrl) && (
        <Card>
          <CardHeader>
            <CardTitle>Konum Linkleri</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Field
              label="Yükleme Noktası"
              value={<NavigationLink url={shipment.originMapsUrl} />}
            />
            <Field
              label="Teslimat Noktası"
              value={<NavigationLink url={shipment.destinationMapsUrl} />}
            />
          </CardContent>
        </Card>
      )}

      {shipment.status !== "COMPLETED" &&
        shipment.status !== "CANCELLED" &&
        shipment.lastKnownLat != null &&
        shipment.lastKnownLng != null && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPinned className="text-muted-foreground size-4" />
                Canlı Konum
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ShipmentLiveMap
                lat={shipment.lastKnownLat.toNumber()}
                lng={shipment.lastKnownLng.toNumber()}
                label={`${shipment.originAddress} → ${shipment.destinationAddress}`}
              />
              {shipment.lastLocationAt && (
                <p className="text-muted-foreground mt-2 text-xs">
                  Son güncelleme: {formatDateTime(shipment.lastLocationAt)}
                </p>
              )}
            </CardContent>
          </Card>
        )}

      <DockReservationCard
        status={shipment.status}
        companyType={ctx.companyType}
        shipmentId={shipment.id}
        assignableDocks={assignableDocks}
        driverSelectionEnabled={shipment.driverDockSelectionEnabled}
        vehicle={
          shipment.vehicle
            ? { plate: shipment.vehicle.plate, vehicleType: shipment.vehicle.vehicleType }
            : null
        }
        driver={
          shipment.driver
            ? { fullName: shipment.driver.fullName, phone: shipment.driver.phone }
            : null
        }
        reservation={
          dockReservation
            ? {
                id: dockReservation.id,
                warehouseId: dockReservation.dock.warehouse.id,
                warehouseName: dockReservation.dock.warehouse.name,
                warehouseAddress: dockReservation.dock.warehouse.address,
                warehouseMapsUrl: dockReservation.dock.warehouse.mapsUrl,
                dockId: dockReservation.dock.id,
                dockName: dockReservation.dock.name,
                startAt: dockReservation.startAt,
                status: dockReservation.status,
              }
            : null
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {shipment.transportMode === TransportMode.ROAD ? (
              <>
                <Truck className="text-muted-foreground size-4" />
                Araç ve Şoför
              </>
            ) : shipment.transportMode === TransportMode.SEA ? (
              <>
                <Ship className="text-muted-foreground size-4" />
                Taşıyıcı &amp; Konteyner
              </>
            ) : (
              <>
                <Plane className="text-muted-foreground size-4" />
                Taşıyıcı &amp; AWB
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {shipment.transportMode === TransportMode.ROAD ? (
            <>
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <span className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                  <Truck className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {shipment.vehicle?.plate ?? "Henüz atanmadı"}
                  </p>
                  {shipment.vehicle && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge variant="outline" className="text-[11px]">
                        {vehicleTypeLabels[shipment.vehicle.vehicleType]}
                      </Badge>
                      <Badge variant="outline" className="text-[11px]">
                        {vehicleBedTypeLabels[shipment.vehicle.bedType]}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <span className="bg-accent-blue/10 text-accent-blue flex size-10 shrink-0 items-center justify-center rounded-full">
                  <User className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {shipment.driver?.fullName ?? "Henüz atanmadı"}
                  </p>
                  {shipment.driver && (
                    <p className="text-muted-foreground truncate text-xs">
                      {shipment.driver.phone}
                      {shipment.driver.experienceYears != null &&
                        ` • ${shipment.driver.experienceYears} yıl deneyim`}
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="col-span-full flex flex-col gap-0.5">
                <span className="text-muted-foreground text-xs">
                  {MODE_FIELD_LABELS.carrierName}
                </span>
                <span className="font-semibold">
                  {shipment.carrierName ?? "Henüz girilmedi"}
                </span>
              </div>
              {modeFields(shipment.transportMode)
                .filter((f) => f !== "carrierName")
                .map((f) => (
                  <div key={f} className="flex flex-col gap-0.5">
                    <span className="text-muted-foreground text-xs">
                      {MODE_FIELD_LABELS[f]}
                    </span>
                    <span className="font-medium">{shipment[f] ?? "—"}</span>
                  </div>
                ))}
              {shipment.loadType && (
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground text-xs">Yük Tipi</span>
                  <span className="font-medium">
                    {loadTypeLabels[shipment.loadType]}
                  </span>
                </div>
              )}
            </>
          )}
          {departurePhoto?.photoUrl && (
            <div className="col-span-full">
              <Field
                label="Yükleme Fotoğrafı"
                value={
                  <a
                    href={`/api/uploads/${departurePhoto.photoUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    Fotoğrafı Görüntüle
                  </a>
                }
              />
            </div>
          )}
          {deliveryPhoto?.photoUrl && (
            <div className="col-span-full">
              <Field
                label="Teslimat Fotoğrafı"
                value={
                  <a
                    href={`/api/uploads/${deliveryPhoto.photoUrl}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-2"
                  >
                    Fotoğrafı Görüntüle
                  </a>
                }
              />
            </div>
          )}
        </CardContent>
      </Card>

      <PriceApprovalCard
        shipmentId={shipment.id}
        companyType={ctx.companyType}
        agreedPrice={shipment.agreedPrice ? shipment.agreedPrice.toNumber() : null}
        priceProposedBy={shipment.priceProposedBy}
        priceApprovedAt={shipment.priceApprovedAt}
        priceRejectedAt={shipment.priceRejectedAt}
      />

      <PaymentCard
        shipmentId={shipment.id}
        companyType={ctx.companyType}
        paymentStatus={shipment.paymentStatus}
        paymentDueDate={shipment.paymentDueDate}
        paidAt={shipment.paidAt}
      />

      <LatestLoadingCard
        shipmentId={shipment.id}
        status={shipment.status}
        latestLoadingAt={shipment.latestLoadingAt}
      />

      <LiveShareCard
        shipmentId={shipment.id}
        hasSupplier={shipment.supplierCompanyId != null}
        status={shipment.status}
      />

      <PickupEtaCard
        shipmentId={shipment.id}
        status={shipment.status}
        companyType={ctx.companyType}
        estimatedPickupArrivalAt={shipment.estimatedPickupArrivalAt}
      />

      <WaybillCard
        shipmentId={shipment.id}
        companyType={ctx.companyType}
        status={shipment.status}
        waybillPhotoUrl={shipment.waybillPhotoUrl}
        confirmed={shipment.waybillConfirmedAt != null}
      />

      <DeliveryDiscrepancyCard
        shipmentId={shipment.id}
        status={shipment.status}
        note={shipment.deliveryDiscrepancyNote}
        recordedAt={shipment.deliveryDiscrepancyAt}
      />

      {(shipment.transportMode !== TransportMode.ROAD || customs) && (
        <CustomsCard
          shipmentId={shipment.id}
          companyType={ctx.companyType}
          customs={customs}
        />
      )}

      <LoadReadyCard
        shipmentId={shipment.id}
        status={shipment.status}
        companyType={ctx.companyType}
        originAddress={shipment.originAddress}
        destinationAddress={shipment.destinationAddress}
        pickupGateInfo={shipment.pickupGateInfo}
        pickupMapsUrl={shipment.pickupMapsUrl}
        loadReadyAt={shipment.loadReadyAt}
      />

      {shipment.status === "COMPLETED" && (
        <RatingCard
          shipmentId={shipment.id}
          companyType={ctx.companyType}
          existingRating={
            rating ? { score: rating.score, comment: rating.comment } : null
          }
        />
      )}

      <Separator />
      <p className="text-muted-foreground text-xs">
        Son güncelleme: {formatDateTime(shipment.updatedAt)}
      </p>
    </div>
  );
}
