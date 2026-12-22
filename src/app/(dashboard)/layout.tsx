import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { DashboardNav } from "@/components/dashboard/nav";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { PageTransition } from "@/components/page-transition";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { UserMenu } from "@/components/dashboard/user-menu";
import { Logo } from "@/components/logo";
import { companyTypeLabels } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { listRecentNotifications } from "@/core/notification/notification-service";
import type { TenantContext } from "@/core/shared/tenant-context";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  // proxy.ts already keeps driver sessions out of (dashboard) routes — this
  // is defense-in-depth, since Server Components aren't guaranteed to run
  // behind proxy.ts on every request. This file calls auth() directly
  // (rather than requireTenantContext()) because it also needs
  // companyName/name for display, which that function doesn't return.
  if (!session?.user || session.user.accountType !== "COMPANY_USER") {
    redirect("/login");
  }
  const user = session.user;

  // Both roles receive notifications now: suppliers get SHIPMENT_REQUESTED /
  // LOAD_READY, customers get VEHICLE_DEPARTED.
  const notificationFeed = await listRecentNotifications({
    userId: user.id,
    companyId: user.companyId,
    companyType: user.companyType,
    companyRole: user.companyRole,
    isPlatformAdmin: user.isPlatformAdmin,
    isDemo: user.isDemo,
  } satisfies TenantContext);

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col border-r md:flex">
        <div className="flex items-center gap-2 border-b px-4 py-3.5">
          <Link href="/dashboard">
            <Logo className="h-8 w-auto" />
          </Link>
        </div>
        <DashboardNav
          companyType={user.companyType}
          companyRole={user.companyRole}
          isPlatformAdmin={user.isPlatformAdmin}
        />
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <header className="pt-safe bg-background/95 sticky top-0 z-30 flex items-center justify-between border-b px-4 py-2.5 backdrop-blur md:px-6">
          <Link href="/dashboard" className="md:hidden">
            <Logo className="h-7 w-auto" />
          </Link>
          <Badge variant="outline" className="hidden md:inline-flex">
            {companyTypeLabels[user.companyType]}
          </Badge>
          <div className="flex items-center gap-1">
            <NotificationBell initialFeed={notificationFeed} />
            <UserMenu userName={user.name ?? ""} companyName={user.companyName} />
          </div>
        </header>
        <main className="pb-appbar flex-1 px-4 pt-4 md:px-6 md:pt-6 md:pb-6">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>

      <BottomNav
        companyType={user.companyType}
        companyRole={user.companyRole}
        isPlatformAdmin={user.isPlatformAdmin}
      />
    </div>
  );
}
