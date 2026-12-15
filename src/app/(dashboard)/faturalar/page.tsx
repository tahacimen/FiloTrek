import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Wallet } from "lucide-react";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as invoiceService from "@/core/invoice/invoice-service";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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

export default async function FaturalarPage() {
  const ctx = await requireTenantContext();
  if (ctx.companyType !== "SUPPLIER") {
    redirect("/dashboard");
  }

  const [invoices, billableCustomers] = await Promise.all([
    invoiceService.listSupplierInvoices(ctx),
    invoiceService.listBillableCustomers(ctx),
  ]);

  const summary = invoices.reduce(
    (acc, inv) => {
      if (inv.status === "DRAFT") acc.draft += 1;
      if (inv.status === "SENT" || inv.status === "PARTIAL") acc.sent += 1;
      if (inv.status === "PAID") acc.paid += 1;
      if (invoiceOverdue(inv.status, inv.dueDate)) acc.overdue += 1;
      if (inv.status === "SENT" || inv.status === "PARTIAL") {
        acc.outstanding += remainingAmount(
          Number(inv.totalAmount),
          sumPayments(inv.payments)
        );
      }
      return acc;
    },
    { draft: 0, sent: 0, paid: 0, overdue: 0, outstanding: 0 }
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Faturalar"
        description="Tamamlanan seferleri gruplayıp müşterilerinize fatura kesin; gönderim ve tahsilat durumunu buradan takip edin."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/faturalar/cari">
                <Wallet />
                Cari Hesaplar
              </Link>
            </Button>
            <Button asChild disabled={billableCustomers.length === 0}>
              <Link href="/faturalar/yeni">
                <Plus />
                Yeni Fatura
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Toplam Fatura" value={invoices.length} />
        <StatCard label="Taslak" value={summary.draft} />
        <StatCard label="Tahsilat Bekleyen" value={summary.sent} tone="warning" />
        <StatCard label="Vadesi Geçmiş" value={summary.overdue} tone="destructive" />
        <StatCard label="Ödendi" value={summary.paid} tone="success" />
      </div>

      {summary.outstanding > 0 && (
        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <span className="text-muted-foreground text-sm">
              Açık (tahsil edilmemiş) tutar
            </span>
            <span className="text-xl font-semibold">
              {priceFmt.format(summary.outstanding)} ₺
            </span>
          </CardContent>
        </Card>
      )}

      {invoices.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          {billableCustomers.length === 0
            ? "Henüz faturalanacak tamamlanmış sefer yok."
            : "Henüz fatura oluşturmadınız. “Yeni Fatura” ile başlayın."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fatura No</TableHead>
              <TableHead>Müşteri</TableHead>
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
                  <TableCell>{inv.customerCompany.name}</TableCell>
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
