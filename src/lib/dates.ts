import type { Booking, JstNow } from "./types.ts";

const JAPAN_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

export function getJstNow(now: Date): JstNow {
  const parts = new Date(now.getTime() + JAPAN_OFFSET_MS).toISOString();
  return { date: parts.slice(0, 10), time: parts.slice(11, 16) };
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  if (value.startsWith("0000-")) return false;

  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: unknown): value is string {
  return (
    typeof value === "string" && value.length === 5 && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  );
}

export function shiftDate(date: string, days: number): string | null {
  if (!isValidDate(date) || !Number.isSafeInteger(days)) return null;

  const next = new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS);
  if (
    !Number.isFinite(next.getTime()) ||
    next.getUTCFullYear() < 1 ||
    next.getUTCFullYear() > 9999
  ) {
    return null;
  }
  return next.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const next = shiftDate(date, days);
  if (!next)
    throw new RangeError("日付を移動できません。0001-01-01〜9999-12-31を指定してください。");
  return next;
}

export function toMinutes(time: string): number {
  if (!isValidTime(time)) return Number.NaN;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function fromMinutes(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new RangeError("時刻は00:00から23:59までです。");
  }
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const remainder = String(minutes % 60).padStart(2, "0");
  return `${hours}:${remainder}`;
}

export function formatDate(date: string): string {
  if (!isValidDate(date)) return date;
  const midnight = new Date(`${date}T00:00:00Z`);
  const month = midnight.getUTCMonth() + 1;
  return `${month}月${midnight.getUTCDate()}日（${WEEKDAYS[midnight.getUTCDay()]}）`;
}

export function isFutureBooking(
  booking: Pick<Booking, "date" | "end" | "status">,
  now: JstNow,
): boolean {
  return (
    booking.status === "active" &&
    (booking.date > now.date || (booking.date === now.date && booking.end > now.time))
  );
}
