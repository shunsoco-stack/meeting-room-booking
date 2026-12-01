import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "会議室・ブース予約ボード",
    short_name: "予約ボード",
    description: "会議室とブースの空きと予約を日本時間で管理します。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "ja",
    background_color: "#f5f6f8",
    theme_color: "#f5f6f8",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
