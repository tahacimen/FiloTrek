import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getInvoice } from "@/core/invoice/invoice-service";
import { requireTenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/app/(print)/fatura/[id]/print-button";
import { invoiceChargeTypeLabels, invoiceStatusLabels } from "@/lib/labels";
import { formatInvoiceNo, remainingAmount, sumPayments } from "@/lib/invoice";

const priceFmt = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const fmtDate = (d: Date | string) => new Date(d).toLocaleDateString("tr-TR");

function Party({
  title,
  name,
  taxNumber,
  address,
  phone,
}: {
  title: string;
  name: string;
  taxNumber?: string | null;
  address?: string | null;
  phone?: string | null;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
        {title}
      </span>
      <span className="text-sm font-medium">{name}</span>
      {taxNumber && (
        <span className="text-muted-foreground text-xs">VKN/TCKN: {taxNumber}</span>
      )}
      {address && <span className="text-muted-foreground text-xs">{address}</span>}
      {phone && <span className="text-muted-foreground text-xs">{phone}</span>}
    </div>
  );
}

export default async function FaturaBelgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireTenantContext();

  let invoice;
  try {
    invoice = await getInvoice(ctx, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const paid = sumPayments(invoice.payments);
  const remaining = remainingAmount(Number(invoice.totalAmount), paid);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 print:px-0 print:py-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/faturalar/${invoice.id}`}>
            <ArrowLeft />
            Faturaya dön
          </Link>
        </Button>
        <PrintButton />
      </div>

      <style>{`@media print { @page { margin: 14mm; } }`}</style>

      <div className="bg-background rounded-lg border p-8 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <Logo className="h-7 w-auto" />
            <h1 className="mt-3 text-xl font-semibold tracking-tight">FATURA</h1>
          </div>
          <div className="text-right text-sm">
            <p className="font-mono font-semibold">
              {formatInvoiceNo(invoice.number)}
            </p>
            <p className="text-muted-foreground text-xs">
              Düzenlenme: {fmtDate(invoice.issueDate)}
            </p>
            {invoice.dueDate && (
              <p className="text-muted-foreground text-xs">
                Vade: {fmtDate(invoice.dueDate)}
              </p>
            )}
            <p className="text-muted-foreground text-xs">
              Durum: {invoiceStatusLabels[invoice.status]}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 py-5">
          <Party
            title="Satıcı (Nakliyeci)"
            name={invoice.supplierCompany.name}
            taxNumber={invoice.supplierCompany.taxNumber}
          />
          <Party
            title="Alıcı (Müşteri)"
            name={invoice.customerCompany.name}
            taxNumber={invoice.customerCompany.taxNumber}
            address={invoice.customerCompany.address}
            phone={invoice.customerCompany.phone}
          />
        </div>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y text-left">
              <th className="py-2 font-semibold">Takip No</th>
              <th className="py-2 font-semibold">Güzergah</th>
              <th className="py-2 font-semibold">Tonaj</th>
              <th className="py-2 text-right font-semibold">Tutar</th>
            </tr>
          </thead>
          <tbody>
            {invoice.shipments.map((s) => (
              <tr key={s.id} className="border-b">
                <td className="py-2 font-mono text-xs">#{s.trackingNumber}</td>
                <td className="py-2">
                  {s.originAddress} → {s.destinationAddress}
                </td>
                <td className="py-2">{s.tonnage.toString()} ton</td>
                <td className="py-2 text-right whitespace-nowrap">
                  {s.agreedPrice ? `${priceFmt.format(Number(s.agreedPrice))} ₺` : "—"}
                </td>
              </tr>
            ))}
            {invoice.lineItems.map((li) => (
              <tr key={li.id} className="border-b">
                <td className="py-2" />
                <td className="py-2" colSpan={2}>
                  {invoiceChargeTypeLabels[li.chargeType]}
                  {li.description && ` · ${li.description}`}
                </td>
                <td className="py-2 text-right whitespace-nowrap">
                  {priceFmt.format(Number(li.amount))} ₺
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <div className="flex w-full max-w-xs flex-col gap-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ara toplam</span>
              <span>{priceFmt.format(Number(invoice.baseAmount))} ₺</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                KDV (%{Number(invoice.vatRate)})
              </span>
              <span>{priceFmt.format(Number(invoice.vatAmount))} ₺</span>
            </div>
            <div className="mt-1 flex justify-between border-t pt-1 text-base font-semibold">
              <span>Genel Toplam</span>
              <span>{priceFmt.format(Number(invoice.totalAmount))} ₺</span>
            </div>
            {paid > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tahsil edilen</span>
                  <span>{priceFmt.format(paid)} ₺</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Kalan Bakiye</span>
                  <span>{priceFmt.format(remaining)} ₺</span>
                </div>
              </>
            )}
          </div>
        </div>

        {invoice.notes && (
          <div className="mt-6 border-t pt-4">
            <span className="text-muted-foreground text-xs">Not</span>
            <p className="text-sm whitespace-pre-wrap">{invoice.notes}</p>
          </div>
        )}

        <div className="text-muted-foreground mt-8 border-t pt-4 text-center text-xs">
          Bu fatura Logigo (logigotr.com) üzerinden oluşturulmuştur.
        </div>
      </div>
    </div>
  );
}
