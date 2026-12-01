import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/app-shell";
import { BoardProvider } from "@/components/board-provider";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "会議室・ブース予約ボード", template: "%s | 会議室・ブース予約ボード" },
  description: "会議室とブースの空きを見ながら予約を管理する、南口オフィスのデモボード。",
  icons: { apple: "/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#f5f6f8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <BoardProvider>
          <AppShell>{children}</AppShell>
        </BoardProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
