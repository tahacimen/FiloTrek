"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Gavel,
  HandCoins,
  LayoutDashboard,
  Menu,
  Package,
  Wallet,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { DashboardNav } from "@/components/dashboard/nav";

type Item = { href: string; label: string; icon: typeof LayoutDashboard };

// Native uygulamalardaki gibi alttaki 4 ana sekme (rol bazlı). İkincil
// sayfaların tamamı "Menü" sekmesinden açılan alt panelde.
const primaryByType: Record<"SUPPLIER" | "CUSTOMER", Item[]> = {
  SUPPLIER: [
    { href: "/dashboard", label: "Panel", icon: LayoutDashboard },
    { href: "/shipments", label: "Seferler", icon: Package },
    { href: "/pazaryeri", label: "Pazar", icon: HandCoins },
    { href: "/faturalar", label: "Fatura", icon: Wallet },
  ],
  CUSTOMER: [
    { href: "/dashboard", label: "Panel", icon: LayoutDashboard },
    { href: "/shipments", label: "Seferler", icon: Package },
    { href: "/taleplerim", label: "Talepler", icon: Gavel },
    { href: "/faturalarim", label: "Fatura", icon: Wallet },
  ],
};

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * Mobil (md altı) alt gezinme çubuğu — telefonda uygulama hissi veren sabit
 * tab bar. 4 ana sekme + tüm menüyü açan "Menü" düğmesi. Masaüstünde (md+)
 * gizlidir; orada sol kenar çubuğu kullanılır.
 */
export function BottomNav({
  companyType,
  companyRole,
  isPlatformAdmin,
}: {
  companyType: "SUPPLIER" | "CUSTOMER";
  companyRole: "ADMIN" | "MEMBER";
  isPlatformAdmin?: boolean;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = primaryByType[companyType];

  // Panel açıkken arka plan kaymasını kilitle.
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            aria-label="Menüyü kapat"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-black/50"
          />
          <div className="bg-background pb-safe absolute inset-x-0 bottom-0 flex max-h-[80vh] flex-col rounded-t-2xl shadow-xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <Logo className="h-7 w-auto" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Kapat"
                className="hover:bg-accent flex size-9 items-center justify-center rounded-lg transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>
            {/* Menüdeki bir bağlantıya tıklanınca paneli kapat (rota değişimini
             * effect yerine tıklamada ele alıyoruz). */}
            <div
              className="overflow-y-auto"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) setMenuOpen(false);
              }}
            >
              <DashboardNav
                companyType={companyType}
                companyRole={companyRole}
                isPlatformAdmin={isPlatformAdmin}
              />
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Ana gezinme"
        className="bg-background/95 pb-safe fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-5">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors active:bg-accent/50",
                  active
                    ? "text-brand"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "size-5 transition-transform active:scale-90",
                    active && "scale-110"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Tüm menü"
            aria-expanded={menuOpen}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors active:bg-accent/50",
              menuOpen
                ? "text-brand"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Menu className="size-5 transition-transform active:scale-90" />
            Menü
          </button>
        </div>
      </nav>
    </>
  );
}
