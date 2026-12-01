import { isValidDate, isValidTime } from "./dates.ts";
import type { BoardData, Booking, Room } from "./types.ts";

export type BackupResult = { ok: true; data: BoardData } | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

function isTimeRange(start: unknown, end: unknown): boolean {
  return (
    typeof start === "string" &&
    typeof end === "string" &&
    isValidTime(start) &&
    isValidTime(end) &&
    start < end
  );
}

function isRoom(value: unknown): value is Room {
  return (
    isRecord(value) &&
    nonEmptyText(value.id) &&
    nonEmptyText(value.name) &&
    (value.kind === "meeting" || value.kind === "booth") &&
    positiveInteger(value.capacity) &&
    Array.isArray(value.equipment) &&
    value.equipment.every(nonEmptyText) &&
    isTimeRange(value.opensAt, value.closesAt)
  );
}

function isBooking(value: unknown): value is Booking {
  return (
    isRecord(value) &&
    nonEmptyText(value.id) &&
    nonEmptyText(value.roomId) &&
    typeof value.date === "string" &&
    isValidDate(value.date) &&
    isTimeRange(value.start, value.end) &&
    nonEmptyText(value.title) &&
    nonEmptyText(value.booker) &&
    positiveInteger(value.attendees) &&
    typeof value.note === "string" &&
    (value.status === "active" || value.status === "cancelled")
  );
}

function uniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

// Existing rows can outlive a room, a capacity change or revised business hours.
export function isBoardData(value: unknown): value is BoardData {
  return (
    isRecord(value) &&
    value.version === 1 &&
    isTimestamp(value.updatedAt) &&
    Array.isArray(value.rooms) &&
    value.rooms.every(isRoom) &&
    uniqueIds(value.rooms) &&
    Array.isArray(value.bookings) &&
    value.bookings.every(isBooking) &&
    uniqueIds(value.bookings)
  );
}

export function parseBackup(text: string, now: Date): BackupResult {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, message: "JSONを読み取れません。書き出したバックアップを選んでください。" };
  }

  if (!isBoardData(value)) {
    return {
      ok: false,
      message: "バックアップの形式が正しくありません。部屋、予約、保存日時を確認してください。",
    };
  }

  if (Date.parse(value.updatedAt) > now.getTime()) {
    return {
      ok: false,
      message: "バックアップの保存日時が端末の現在日時より先です。端末の日時を確認してください。",
    };
  }

  return { ok: true, data: value };
}

export function serializeBackup(data: BoardData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}
