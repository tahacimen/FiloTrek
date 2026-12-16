import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";

import { getInvoice } from "@/core/invoice/invoice-service";
import { requireTenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusChip } from "@/components/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InvoiceActions } from "@/app/(dashboard)/faturalar/[id]/invoice-actions";
import { InvoicePayments } from "@/app/(dashboard)/faturalar/[id]/invoice-payments";
import {
  invoiceChargeTypeLabels,
  invoiceStatusBadgeVariant,
  invoiceStatusLabels,
} from "@/lib/labels";
import {
  formatInvoiceNo,
  invoiceOverdue,
  remainingAmount,
  sumPayments,
} from "@/lib/invoice";
import { formatDateTime } from "@/lib/format";

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const fmtDate = (d: Date | string) => new Date(d).toLocaleDateString("tr-TR");

export default async function FaturaDetayPage({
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

  const isSupplier = ctx.companyType === "SUPPLIER";
  const overdue = invoiceOverdue(invoice.status, invoice.dueDate);
  const paid = sumPayments(invoice.payments);
  const remaining = remainingAmount(Number(invoice.totalAmount), paid);
  const showPayments =
    invoice.status === "SENT" ||
    invoice.status === "PARTIAL" ||
    invoice.status === "PAID";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-1">
          <Link href={isSupplier ? "/faturalar" : "/faturalarim"}>
            <ArrowLeft />
            {isSupplier ? "Faturalar" : "Faturalarım"}
          </Link>
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-mono text-2xl font-semibold tracking-tight">
              {formatInvoiceNo(invoice.number)}
            </h1>
            <p className="text-muted-foreground text-sm">
              {isSupplier
                ? invoice.customerCompany.name
                : invoice.supplierCompany.name}{" "}
              · {fmtDate(invoice.issueDate)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusChip
              variant={invoiceStatusBadgeVariant[invoice.status]}
              className="text-sm"
            >
              {invoiceStatusLabels[invoice.status]}
            </StatusChip>
            {overdue && <StatusChip variant="destructive">Vadesi geçti</StatusChip>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isSupplier && (
          <InvoiceActions invoiceId={invoice.id} status={invoice.status} />
        )}
        <Button asChild variant="outline" size="sm">
          <Link href={`/fatura/${invoice.id}`} target="_blank">
            <Printer />
            Yazdır / PDF
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faturalanan Seferler</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Takip No</TableHead>
                <TableHead>Güzergah</TableHead>
                <TableHead>Tonaj</TableHead>
                <TableHead className="text-right">Tutar</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoice.shipments.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs">
                    #{s.trackingNumber}
                  </TableCell>
                  <TableCell>
                    {s.originAddress} → {s.destinationAddress}
                  </TableCell>
                  <TableCell>{s.tonnage.toString()} ton</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {s.agreedPrice ? `${priceFmt.format(Number(s.agreedPrice))} ₺` : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {invoice.lineItems.length > 0 && (
            <div className="mt-4 flex flex-col gap-1.5 border-t pt-4">
              <p className="text-muted-foreground text-xs font-medium">
                Ek Kalemler
              </p>
              {invoice.lineItems.map((li) => (
                <div
                  key={li.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="min-w-0 truncate">
                    {invoiceChargeTypeLabels[li.chargeType]}
                    {li.description && (
                      <span className="text-muted-foreground">
                        {" "}
                        · {li.description}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 whitespace-nowrap">
                    {priceFmt.format(Number(li.amount))} ₺
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-col gap-1 border-t pt-4 text-sm">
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
            <div className="flex justify-between text-base font-semibold">
              <span>Genel toplam</span>
              <span>{priceFmt.format(Number(invoice.totalAmount))} ₺</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {showPayments && (
        <InvoicePayments
          invoiceId={invoice.id}
          status={invoice.status}
          payments={invoice.payments.map((p) => ({
            id: p.id,
            amount: Number(p.amount),
            paidAt: new Date(p.paidAt).toISOString(),
            note: p.note,
          }))}
          paid={paid}
          remaining={remaining}
          isSupplier={isSupplier}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detaylar</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Düzenlenme</span>
            <span>{fmtDate(invoice.issueDate)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Vade</span>
            <span>{invoice.dueDate ? fmtDate(invoice.dueDate) : "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Gönderilme</span>
            <span>{invoice.sentAt ? formatDateTime(invoice.sentAt) : "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Ödenme</span>
            <span>{invoice.paidAt ? formatDateTime(invoice.paidAt) : "—"}</span>
          </div>
          {invoice.notes && (
            <div className="col-span-2 flex flex-col sm:col-span-3">
              <span className="text-muted-foreground text-xs">Not</span>
              <span className="whitespace-pre-wrap">{invoice.notes}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
