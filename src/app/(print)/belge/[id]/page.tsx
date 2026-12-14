import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getShipment } from "@/core/shipment/shipment-service";
import { requireTenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/app/(print)/belge/[id]/print-button";
import { paymentStatusLabels, vehicleTypeLabels } from "@/lib/labels";
import {
  loadTypeLabels,
  shipmentStatusLabel,
  transportModeLabels,
} from "@/lib/transport-mode";
import { formatDateTime } from "@/lib/format";
import { TransportMode } from "@/generated/prisma/enums";

function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="text-sm font-medium">{value || "—"}</span>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="break-inside-avoid">
      <h2 className="border-b pb-1 text-sm font-semibold tracking-tight">
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">{children}</div>
    </section>
  );
}

export default async function TransportDocumentPage({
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

  const isRoad = shipment.transportMode === TransportMode.ROAD;
  const price = shipment.agreedPrice ? `${shipment.agreedPrice.toString()} ₺` : "—";

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 print:px-0 print:py-0">
      {/* On-screen action bar — hidden when printing. */}
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/shipments/${shipment.id}`}>
            <ArrowLeft />
            Sefer detayına dön
          </Link>
        </Button>
        <PrintButton />
      </div>

      <style>{`@media print { @page { margin: 14mm; } }`}</style>

      <div className="bg-background rounded-lg border p-8 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Document header */}
        <div className="flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <Logo className="h-7 w-auto" />
            <h1 className="mt-3 text-xl font-semibold tracking-tight">
              Taşıma Belgesi
            </h1>
          </div>
          <div className="text-right text-sm">
            <p className="font-semibold">Takip No: #{shipment.trackingNumber}</p>
            <p className="text-muted-foreground text-xs">
              Belge tarihi: {formatDateTime(new Date())}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 pt-5">
          <Section title="Taraflar">
            <Field label="Müşteri" value={shipment.customerCompany.name} />
            <Field
              label="Tedarikçi / Nakliyeci"
              value={shipment.supplierCompany?.name ?? "Henüz atanmadı"}
            />
          </Section>

          <Section title="Güzergah">
            <Field label="Yükleme" value={shipment.originAddress} />
            <Field label="Teslim" value={shipment.destinationAddress} />
            <Field
              label="Mesafe"
              value={`${shipment.distanceKm.toString()} km`}
            />
          </Section>

          <Section title="Yük">
            <Field label="Tonaj" value={`${shipment.tonnage.toString()} ton`} />
            <Field
              label="Yük tipi"
              value={shipment.loadType ? loadTypeLabels[shipment.loadType] : "—"}
            />
            <Field label="Açıklama" value={shipment.cargoDescription} />
            <Field
              label="Özellik"
              value={
                [
                  shipment.isDangerousGoods ? "Tehlikeli Madde" : null,
                  shipment.requiresColdChain ? "Soğuk Zincir" : null,
                ]
                  .filter(Boolean)
                  .join(", ") || "—"
              }
            />
          </Section>

          <Section title="Taşıma">
            <Field
              label="Taşıma türü"
              value={transportModeLabels[shipment.transportMode]}
            />
            {isRoad ? (
              <>
                <Field
                  label="Araç"
                  value={
                    shipment.vehicle
                      ? `${shipment.vehicle.plate} (${vehicleTypeLabels[shipment.vehicle.vehicleType]})`
                      : "—"
                  }
                />
                <Field
                  label="Şoför"
                  value={shipment.driver?.fullName}
                />
              </>
            ) : (
              <>
                <Field label="Taşıyıcı" value={shipment.carrierName} />
                <Field
                  label={
                    shipment.transportMode === TransportMode.SEA
                      ? "Konteyner / Gemi"
                      : "AWB / Uçuş"
                  }
                  value={
                    shipment.transportMode === TransportMode.SEA
                      ? [shipment.containerNumber, shipment.vesselName]
                          .filter(Boolean)
                          .join(" · ") || "—"
                      : [shipment.airwaybillNumber, shipment.flightNumber]
                          .filter(Boolean)
                          .join(" · ") || "—"
                  }
                />
                <Field label="Rezervasyon No" value={shipment.bookingNumber} />
              </>
            )}
          </Section>

          <Section title="Ücret & Ödeme">
            <Field label="Anlaşılan fiyat" value={price} />
            <Field
              label="Ödeme durumu"
              value={paymentStatusLabels[shipment.paymentStatus]}
            />
            <Field
              label="Vade"
              value={
                shipment.paymentDueDate
                  ? new Date(shipment.paymentDueDate).toLocaleDateString("tr-TR")
                  : "—"
              }
            />
          </Section>

          <Section title="Durum & Tarihler">
            <Field
              label="Sefer durumu"
              value={shipmentStatusLabel(
                shipment.transportMode,
                shipment.status,
                ctx.companyType
              )}
            />
            <Field
              label="Oluşturma"
              value={formatDateTime(shipment.createdAt)}
            />
            <Field
              label="Tamamlanma"
              value={
                shipment.completedAt
                  ? formatDateTime(shipment.completedAt)
                  : "—"
              }
            />
          </Section>

          {shipment.deliveryDiscrepancyNote && (
            <section className="break-inside-avoid">
              <h2 className="border-b pb-1 text-sm font-semibold tracking-tight">
                Teslimde Tutarsızlık / Hasar
              </h2>
              <p className="mt-2 text-sm whitespace-pre-wrap">
                {shipment.deliveryDiscrepancyNote}
              </p>
              {shipment.deliveryDiscrepancyAt && (
                <p className="text-muted-foreground mt-1 text-xs">
                  Kayıt: {formatDateTime(shipment.deliveryDiscrepancyAt)}
                </p>
              )}
            </section>
          )}
        </div>

        <div className="text-muted-foreground mt-8 border-t pt-4 text-center text-xs">
          Bu belge Logigo (logigotr.com) üzerinden otomatik oluşturulmuştur.
        </div>
      </div>
    </div>
  );
}
