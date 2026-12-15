import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getCustomerStatement } from "@/core/invoice/invoice-service";
import { requireTenantContext } from "@/core/shared/tenant-context";
import { NotFoundError } from "@/core/shared/errors";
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
import { formatInvoiceNo, invoiceOverdue } from "@/lib/invoice";

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const fmtDate = (d: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("tr-TR") : "—";

export default async function CariEkstrePage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  const ctx = await requireTenantContext();
  if (ctx.companyType !== "SUPPLIER") {
    redirect("/dashboard");
  }

  let statement;
  try {
    statement = await getCustomerStatement(ctx, customerId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { customer, invoices, totals } = statement;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-1">
          <Link href="/faturalar/cari">
            <ArrowLeft />
            Cari Hesaplar
          </Link>
        </Button>
        <PageHeader
          title={customer.name}
          description="Bu müşteriye kesilen faturalar ve cari bakiye."
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Toplam Kesilen"
          value={`${priceFmt.format(totals.invoiced)} ₺`}
        />
        <StatCard
          label="Tahsil Edilen"
          value={`${priceFmt.format(totals.paid)} ₺`}
          tone="success"
        />
        <StatCard
          label="Açık Bakiye"
          value={`${priceFmt.format(totals.outstanding)} ₺`}
          tone={totals.outstanding > 0 ? "warning" : "default"}
        />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fatura No</TableHead>
            <TableHead>Düzenlenme</TableHead>
            <TableHead>Vade</TableHead>
            <TableHead className="text-right">Tutar</TableHead>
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
                <TableCell className="text-sm">{fmtDate(inv.issueDate)}</TableCell>
                <TableCell className="text-sm">{fmtDate(inv.dueDate)}</TableCell>
                <TableCell className="text-right whitespace-nowrap font-medium">
                  {priceFmt.format(Number(inv.totalAmount))} ₺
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
    </div>
  );
}
