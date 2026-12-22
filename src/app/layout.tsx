import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Logigo | Filo ve Sevkiyat Yönetim Yazılımı",
  description:
    "Nakliye firmaları ve yük sahibi işletmeler için filo, sürücü, yük ilanı, teklif ve sevkiyat yönetimini tek panelde toplayan B2B yazılım.",
  // iOS'ta "Ana ekrana ekle" ile açıldığında tam ekran uygulama gibi görünür
  // (Safari çubukları gizlenir); başlık ve durum çubuğu stili ayarlanır.
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Logigo",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Ekran tek sabit boyutta kalsın — native uygulama gibi parmakla
  // yakınlaştırma (pinch-zoom) kapalı. Input'lar zaten 16px olduğundan
  // odaklanınca da zoom olmaz.
  maximumScale: 1,
  userScalable: false,
  // Çentik/yuvarlak köşeli ekranlarda içeriğin kenarlara dayanması ve
  // safe-area env() değerlerinin çalışması için.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#232320" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
