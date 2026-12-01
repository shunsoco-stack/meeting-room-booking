import type { Metadata } from "next";
import { BookingsView } from "@/components/bookings-view";

export const metadata: Metadata = { title: "予約一覧" };

export default function Page() {
  return <BookingsView />;
}
