import type { MetadataRoute } from "next";

/**
 * Web App Manifest — telefonda "Ana ekrana ekle" ile Logigo'yu kurulabilir,
 * tam ekran (tarayıcı çubukları olmadan) bir uygulama gibi açtırır. Service
 * worker eklemiyoruz (sıkı CSP'yi sade tutmak + çevrimdışı önbellek
 * karmaşasından kaçınmak için); iOS/Android'de manuel "Ana ekrana ekle"
 * standalone görünüm + ikon + açılış ekranı için bu manifest yeterli.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Logigo — Filo ve Sevkiyat Yönetimi",
    short_name: "Logigo",
    description:
      "Nakliye ve yük yönetimini tek panelde toplayan B2B filo & sevkiyat yazılımı.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "tr",
    dir: "ltr",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
