import type { Metadata } from "next";
import { DailyBoard } from "@/components/daily-board";

export const metadata: Metadata = { title: "日別の空き" };

export function generateStaticParams() {
  // Install the same shell the service worker can use for any valid date.
  return [{ date: "2000-01-01" }];
}

export default function Page() {
  return <DailyBoard />;
}
