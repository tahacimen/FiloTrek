import Link from "next/link";
import { redirect } from "next/navigation";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as invoiceService from "@/core/invoice/invoice-service";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { StatusChip } from "@/components/status-chip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { invoiceStatusBadgeVariant, invoiceStatusLabels } from "@/lib/labels";
import {
  formatInvoiceNo,
  invoiceOverdue,
  remainingAmount,
  sumPayments,
} from "@/lib/invoice";

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

export default async function FaturalarimPage() {
  const ctx = await requireTenantContext();
  if (ctx.companyType !== "CUSTOMER") {
    redirect("/dashboard");
  }

  const invoices = await invoiceService.listCustomerInvoices(ctx);

  const summary = invoices.reduce(
    (acc, inv) => {
      if (inv.status === "SENT" || inv.status === "PARTIAL") {
        acc.open += 1;
        acc.openAmount += remainingAmount(
          Number(inv.totalAmount),
          sumPayments(inv.payments)
        );
      }
      if (inv.status === "PAID") acc.paid += 1;
      if (invoiceOverdue(inv.status, inv.dueDate)) acc.overdue += 1;
      return acc;
    },
    { open: 0, paid: 0, overdue: 0, openAmount: 0 }
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Faturalarım"
        description="Nakliyecilerinizin size kestiği faturalar — tutar, vade ve ödeme durumu."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Toplam Fatura" value={invoices.length} />
        <StatCard label="Ödeme Bekleyen" value={summary.open} tone="warning" />
        <StatCard label="Vadesi Geçmiş" value={summary.overdue} tone="destructive" />
        <StatCard
          label="Açık Tutar"
          value={`${priceFmt.format(summary.openAmount)} ₺`}
        />
      </div>

      {invoices.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          Henüz size kesilmiş bir fatura yok.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fatura No</TableHead>
              <TableHead>Nakliyeci</TableHead>
              <TableHead>Sefer</TableHead>
              <TableHead>Toplam</TableHead>
              <TableHead>Vade</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((inv) => {
              const overdue = invoiceOverdue(inv.status, inv.dueDate);
              return (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs">
                    {formatInvoiceNo(inv.number)}
                  </TableCell>
                  <TableCell>{inv.supplierCompany.name}</TableCell>
                  <TableCell>{inv.shipments.length}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">
                    {priceFmt.format(Number(inv.totalAmount))} ₺
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {inv.dueDate
                      ? new Date(inv.dueDate).toLocaleDateString("tr-TR")
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <StatusChip variant={invoiceStatusBadgeVariant[inv.status]}>
                        {invoiceStatusLabels[inv.status]}
                      </StatusChip>
                      {overdue && (
                        <StatusChip variant="destructive">Vadesi geçti</StatusChip>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="h-auto px-2 py-1"
                    >
                      <Link href={`/faturalar/${inv.id}`}>Detay</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
