"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/dates";
import { OFFICE_NAME } from "@/lib/seed";
import { AppLink } from "./app-link";
import { useBoard } from "./board-provider";
import { Icon, type IconName } from "./icon";

const navigation: { icon: IconName; href: string; label: string; short: string }[] = [
  { icon: "home", href: "/", label: "今日の見通し", short: "今日" },
  { icon: "list", href: "/bookings", label: "予約一覧", short: "予約" },
  { icon: "calendar", href: "/bookings/", label: "日別の空き", short: "空き" },
  { icon: "rooms", href: "/rooms", label: "部屋・ブース", short: "部屋" },
  { icon: "shield", href: "/backup", label: "バックアップ", short: "保存" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { now, problem } = useBoard();

  function renderNavigation(mobile: boolean) {
    return navigation.map((item) => {
      const daily = item.href === "/bookings/";
      const current = daily ? pathname.startsWith(item.href) : pathname === item.href;
      const href = daily ? (now ? `/bookings/${now.date}` : "/bookings") : item.href;
      return (
        <AppLink
          key={item.href}
          href={href}
          className="nav-link"
          aria-current={current ? "page" : undefined}
        >
          <Icon name={item.icon} />
          <span>{mobile ? item.short : item.label}</span>
        </AppLink>
      );
    });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        本文へ移動
      </a>
      <aside className="sidebar">
        <AppLink href="/" className="brand">
          <span className="brand-icon">
            <Icon name="calendar" width={24} height={24} />
          </span>
          <span>
            会議室・ブース<small>予約ボード</small>
          </span>
        </AppLink>
        <nav className="sidebar-nav" aria-label="メインメニュー">
          {renderNavigation(false)}
        </nav>
        <div className="sidebar-footer">
          <div className="demo-label">
            <span /> デモ用の架空データです
          </div>
          <AppLink
            href="/about"
            className="nav-link"
            aria-current={pathname === "/about" ? "page" : undefined}
          >
            <Icon name="info" /> このデモについて
          </AppLink>
        </div>
      </aside>
      <div className="app-workspace">
        <header className="app-header">
          <AppLink href="/" className="mobile-brand" aria-label="会議室・ブース予約ボード">
            <Icon name="calendar" />
          </AppLink>
          <div className="office">
            <Icon name="building" /> {OFFICE_NAME}
          </div>
          <div className="header-time">
            <span>{now ? formatDate(now.date) : "日本時間"}</span>
            <span>
              <Icon name="clock" width={16} height={16} /> {now?.time ?? "—:—"} <small>JST</small>
            </span>
          </div>
          <AppLink href="/about" className="icon-button mobile-about" aria-label="このデモについて">
            <Icon name="info" />
          </AppLink>
        </header>
        <main className="main-content" id="main" tabIndex={-1}>
          {problem && pathname !== "/backup" && (
            <div className="notice notice-error" role="alert">
              <Icon name="alert" />{" "}
              <div>
                {problem} <AppLink href="/backup">バックアップを開く</AppLink>
              </div>
            </div>
          )}
          {children}
          <footer className="mobile-demo">デモ用の架空データです</footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="メインメニュー">
        {renderNavigation(true)}
      </nav>
    </div>
  );
}
