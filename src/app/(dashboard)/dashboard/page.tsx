import Link from "next/link";
import { Truck } from "lucide-react";

import { requireTenantContext } from "@/core/shared/tenant-context";
import { getDashboardData, getOperationalKpis } from "@/core/dashboard/dashboard-service";
import { getSupplierScorecard } from "@/core/scorecard/scorecard-service";
import { getCompanyEmissionsSummary } from "@/core/emissions/emissions-service";
import {
  getActiveShipmentsForTracking,
  listShipments,
} from "@/core/shipment/shipment-service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { AttentionPanel } from "@/components/dashboard/attention-panel";
import { AutoRefresh } from "@/components/dashboard/auto-refresh";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { MonthlyRevenueChart } from "@/components/dashboard/monthly-revenue-chart";
import { StatusBreakdownChart } from "@/components/dashboard/status-breakdown-chart";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { FeaturedShipmentPanel } from "@/components/dashboard/featured-shipment-panel";
import { ScorecardCard } from "@/components/dashboard/scorecard-card";
import { OperationalKpiCard } from "@/components/dashboard/operational-kpi-card";
import { CarbonFootprintCard } from "@/components/dashboard/carbon-footprint-card";
import { LiveTrackingBoard } from "@/components/dashboard/live-tracking-board";
import { Reveal } from "@/components/motion/reveal";
import { customerShipmentStatusLabels } from "@/lib/labels";
import { buildShipmentAttentionItems, overdueInvoiceItem } from "@/lib/attention";
import * as invoiceService from "@/core/invoice/invoice-service";

export default async function DashboardPage() {
  const ctx = await requireTenantContext();

  if (ctx.companyType === "CUSTOMER") {
    const [
      shipments,
      operationalKpis,
      emissionsSummary,
      trackingShipments,
      invoices,
    ] = await Promise.all([
      listShipments(ctx),
      getOperationalKpis(ctx),
      getCompanyEmissionsSummary(ctx),
      getActiveShipmentsForTracking(ctx),
      invoiceService.listCustomerInvoices(ctx),
    ]);
    const counts = shipments.reduce(
      (acc, s) => {
        acc[s.status] = (acc[s.status] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    const attentionItems = buildShipmentAttentionItems(shipments, "CUSTOMER");
    const invoiceItem = overdueInvoiceItem(invoices, "CUSTOMER");
    if (invoiceItem) attentionItems.unshift(invoiceItem);

    return (
      <div className="flex flex-col gap-6">
        <AutoRefresh intervalMs={30_000} />
        <PageHeader
          title="Gösterge Paneli"
          description="Firmanıza ait seferlerin genel durumu."
        />

        <AttentionPanel items={attentionItems} />

        <Reveal>
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-medium">Yeni bir yük için araç mı lazım?</p>
                <p className="text-muted-foreground text-sm">
                  Tedarikçilerimizden birini seçip tek adımda araç talep edin.
                </p>
              </div>
              <Button asChild size="lg">
                <Link href="/shipments/request">
                  <Truck />
                  Araç Çağır
                </Link>
              </Button>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={60}>
          <LiveTrackingBoard
            shipments={trackingShipments}
            companyType={ctx.companyType}
          />
        </Reveal>

        <Reveal delay={90}>
          <Card>
            <CardHeader>
              <CardTitle>Sefer Durumu Dağılımı ({shipments.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusBreakdownChart
                counts={counts}
                labels={customerShipmentStatusLabels}
                unitLabel="Sefer"
              />
            </CardContent>
          </Card>
        </Reveal>

        <Reveal
          as="div"
          delay={180}
          className="grid items-stretch gap-4 lg:grid-cols-2"
        >
          <OperationalKpiCard kpis={operationalKpis} />
          <CarbonFootprintCard summary={emissionsSummary} />
        </Reveal>
      </div>
    );
  }

  const [
    data,
    scorecard,
    emissionsSummary,
    trackingShipments,
    allShipments,
    invoices,
  ] = await Promise.all([
    getDashboardData(ctx),
    getSupplierScorecard(ctx.companyId),
    getCompanyEmissionsSummary(ctx),
    getActiveShipmentsForTracking(ctx),
    listShipments(ctx),
    invoiceService.listSupplierInvoices(ctx),
  ]);
  const attentionItems = buildShipmentAttentionItems(allShipments, "SUPPLIER");
  const invoiceItem = overdueInvoiceItem(invoices, "SUPPLIER");
  if (invoiceItem) attentionItems.unshift(invoiceItem);

  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh intervalMs={30_000} />
      <PageHeader
        title="Gösterge Paneli"
        description="Filonuzun anlık durumuna genel bakış."
      />

      <AttentionPanel items={attentionItems} />

      <Reveal>
        <ScorecardCard scorecard={scorecard} />
      </Reveal>

      <KpiCards
        totalVehicles={data.totalVehicles}
        availableVehicles={data.availableVehicles}
        enRouteVehicles={data.enRouteVehicles}
        idleDrivers={data.idleDrivers}
      />

      <Reveal delay={60}>
        <LiveTrackingBoard
          shipments={trackingShipments}
          companyType={ctx.companyType}
        />
      </Reveal>

      <Reveal as="div" className="grid items-stretch gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Aylık Ciro & Sefer (Son 6 Ay)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 items-center">
            <MonthlyRevenueChart data={data.monthlyRevenueTrend} />
          </CardContent>
        </Card>

        <FeaturedShipmentPanel
          shipment={data.featuredShipment}
          history={data.featuredShipmentHistory}
        />
      </Reveal>

      <Reveal as="div" className="grid items-stretch gap-4 lg:grid-cols-2">
        <OperationalKpiCard kpis={data.operationalKpis} />
        <CarbonFootprintCard summary={emissionsSummary} />
      </Reveal>

      <Reveal delay={180}>
        <ActivityFeed rows={data.recentActivity} />
      </Reveal>
    </div>
  );
}
