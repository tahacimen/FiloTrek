"use client";

import { usePathname } from "next/navigation";

/**
 * Her gezinmede içeriğe hafif bir "beliriş + yukarı kayma" animasyonu oynatır
 * (native uygulama geçiş hissi). pathname'i `key` olarak vererek rota
 * değişince sarmalayıcı yeniden monte edilir ve CSS animasyonu tekrar başlar.
 * Hareket azaltma tercihinde animasyon globals.css'te devre dışı kalır.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
