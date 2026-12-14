import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireTenantContext } from "@/core/shared/tenant-context";
import * as invoiceService from "@/core/invoice/invoice-service";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import {
  InvoiceCreateForm,
  type BillableShipment,
} from "@/app/(dashboard)/faturalar/yeni/invoice-create-form";

export default async function YeniFaturaPage() {
  const ctx = await requireTenantContext();
  if (ctx.companyType !== "SUPPLIER") {
    redirect("/dashboard");
  }

  const rows = await invoiceService.listAllBillableForSupplier(ctx);
  const billable: BillableShipment[] = rows.map((s) => ({
    id: s.id,
    trackingNumber: s.trackingNumber,
    origin: s.originAddress,
    destination: s.destinationAddress,
    tonnage: s.tonnage.toString(),
    price: Number(s.agreedPrice),
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    customerId: s.customerCompany.id,
    customerName: s.customerCompany.name,
  }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-1">
          <Link href="/faturalar">
            <ArrowLeft />
            Faturalar
          </Link>
        </Button>
        <PageHeader
          title="Yeni Fatura"
          description="Müşteri seçin, faturalanacak tamamlanmış seferleri işaretleyin, KDV ve vadeyi belirleyip oluşturun."
        />
      </div>

      <InvoiceCreateForm billable={billable} />
    </div>
  );
}
