import { getJstNow } from "./dates.ts";
import type { Booking, Room } from "./types.ts";

export function escapeCsvCell(value: string | number): string {
  const text = String(value);
  const safe = /^[\t\r\n]|^\s*[=+@＝＋－＠-]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function createBookingsCsv(bookings: readonly Booking[], rooms: readonly Room[]): string {
  const roomNames = new Map(rooms.map(({ id, name }) => [id, name]));
  const header = ["日付", "部屋・ブース", "開始", "終了", "件名", "予約者", "人数", "備考", "状態"];
  const rows = bookings.map((booking) => [
    booking.date,
    roomNames.get(booking.roomId) ?? "削除済みの部屋",
    booking.start,
    booking.end,
    booking.title,
    booking.booker,
    booking.attendees,
    booking.note,
    booking.status === "cancelled" ? "取消済み" : "予約済み",
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
}

export function bookingCsvFilename(now: Date): string {
  return `meeting-room-bookings-${getJstNow(now).date}.csv`;
}
