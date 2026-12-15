import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as invoiceService from "@/core/invoice/invoice-service";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const priceFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

export default async function CariHesaplarPage() {
  const ctx = await requireTenantContext();
  if (ctx.companyType !== "SUPPLIER") {
    redirect("/dashboard");
  }

  const balances = await invoiceService.getCustomerBalances(ctx);
  const grand = balances.reduce(
    (acc, b) => {
      acc.invoiced += b.invoiced;
      acc.paid += b.paid;
      acc.outstanding += b.outstanding;
      return acc;
    },
    { invoiced: 0, paid: 0, outstanding: 0 }
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-1">
          <Link href="/faturalar">
            <ArrowLeft />
            Faturalar
          </Link>
        </Button>
        <PageHeader
          title="Cari Hesaplar"
          description="Müşteri bazında kesilen, tahsil edilen ve açık (bekleyen) fatura tutarları."
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Toplam Kesilen"
          value={`${priceFmt.format(grand.invoiced)} ₺`}
        />
        <StatCard
          label="Tahsil Edilen"
          value={`${priceFmt.format(grand.paid)} ₺`}
          tone="success"
        />
        <StatCard
          label="Açık Bakiye"
          value={`${priceFmt.format(grand.outstanding)} ₺`}
          tone={grand.outstanding > 0 ? "warning" : "default"}
        />
      </div>

      {balances.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">
          Henüz kesilmiş (gönderilmiş) fatura yok.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Müşteri</TableHead>
              <TableHead>Fatura</TableHead>
              <TableHead className="text-right">Kesilen</TableHead>
              <TableHead className="text-right">Tahsil</TableHead>
              <TableHead className="text-right">Açık Bakiye</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {balances.map((b) => (
              <TableRow key={b.customerId}>
                <TableCell className="font-medium">{b.customerName}</TableCell>
                <TableCell>{b.count}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {priceFmt.format(b.invoiced)} ₺
                </TableCell>
                <TableCell className="text-right whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                  {priceFmt.format(b.paid)} ₺
                </TableCell>
                <TableCell
                  className={`text-right font-medium whitespace-nowrap ${
                    b.outstanding > 0 ? "text-amber-700 dark:text-amber-400" : ""
                  }`}
                >
                  {priceFmt.format(b.outstanding)} ₺
                </TableCell>
                <TableCell>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="h-auto px-2 py-1"
                  >
                    <Link href={`/faturalar/cari/${b.customerId}`}>Ekstre</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
