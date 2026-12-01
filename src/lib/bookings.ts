import { getScheduleIssues, timesOverlap } from "./conflicts.ts";
import type { ScheduleIssue } from "./conflicts.ts";
import { isValidDate, isValidTime, toMinutes } from "./dates.ts";
import type { Booking, BookingDraft, JstNow, Room, TimeSlot } from "./types.ts";

export interface RoomAvailability {
  room: Room;
  slots: TimeSlot[];
}

export interface TodayOverview {
  inUse: Booking[];
  upcoming: Booking[];
  startingSoon: Booking[];
  issues: ScheduleIssue[];
  availability: RoomAvailability[];
}

export function validateBooking(
  draft: BookingDraft,
  rooms: readonly Room[],
  bookings: readonly Booking[],
  excludeId?: string,
): string | null {
  if (!isValidDate(draft.date)) return "日付をYYYY-MM-DD形式で正しく入力してください。";

  const room = rooms.find((item) => item.id === draft.roomId);
  if (!room) return "予約する部屋・ブースを選んでください。";
  if (!isValidTime(draft.start) || !isValidTime(draft.end)) {
    return "開始と終了をHH:MM（00:00〜23:59）で入力してください。";
  }
  if (draft.start === draft.end) return "開始と終了に同じ時刻は指定できません。";
  if (draft.end < draft.start) {
    return "終了は開始より後の時刻にしてください。日付をまたぐ場合は日ごとに予約してください。";
  }
  if (draft.start < room.opensAt || draft.end > room.closesAt) {
    return `「${room.name}」の利用時間（${room.opensAt}〜${room.closesAt}）内で予約してください。`;
  }
  if (!draft.title.trim() || draft.title.trim().length > 60) {
    return "件名は1〜60文字で入力してください。";
  }
  if (!draft.booker.trim() || draft.booker.trim().length > 30) {
    return "予約者は1〜30文字で入力してください。";
  }
  if (!Number.isSafeInteger(draft.attendees) || draft.attendees < 1) {
    return "人数は1以上の整数で入力してください。";
  }
  if (draft.attendees > room.capacity) {
    return `「${room.name}」の定員は${room.capacity}人です。人数を減らすか、広い部屋を選んでください。`;
  }
  if (draft.note.trim().length > 160) return "備考は160文字以内で入力してください。";

  const conflict = bookings.find(
    (booking) =>
      booking.id !== excludeId &&
      booking.status === "active" &&
      booking.date === draft.date &&
      booking.roomId === draft.roomId &&
      timesOverlap(booking, draft),
  );
  if (conflict) {
    return `「${room.name}」の${conflict.start}〜${conflict.end}は「${conflict.title}」で予約済みです。時間か部屋を変更してください。`;
  }
  return null;
}

export function bookingsForDate(bookings: readonly Booking[], date: string): Booking[] {
  return bookings
    .filter((booking) => booking.date === date)
    .sort((first, second) => first.start.localeCompare(second.start));
}

export function getAvailableSlots(
  room: Room,
  bookings: readonly Booking[],
  date: string,
): TimeSlot[] {
  const scheduled = bookingsForDate(bookings, date).filter(
    (booking) => booking.roomId === room.id && booking.status === "active",
  );
  const slots: TimeSlot[] = [];
  let cursor = room.opensAt;

  for (const booking of scheduled) {
    if (booking.end <= cursor) continue;
    if (booking.start >= room.closesAt) break;
    if (booking.start > cursor) slots.push({ start: cursor, end: booking.start });
    cursor = booking.end;
  }
  if (cursor < room.closesAt) slots.push({ start: cursor, end: room.closesAt });

  return slots;
}

export function getTodayOverview(
  rooms: readonly Room[],
  bookings: readonly Booking[],
  now: JstNow,
): TodayOverview {
  const roomIds = new Set(rooms.map((room) => room.id));
  const today = bookingsForDate(bookings, now.date).filter(
    (booking) => booking.status === "active" && roomIds.has(booking.roomId),
  );
  const inUse = today.filter((booking) => booking.start <= now.time && now.time < booking.end);
  const upcoming = today.filter((booking) => booking.start > now.time);
  const nowMinutes = toMinutes(now.time);
  const startingSoon = upcoming.filter((booking) => toMinutes(booking.start) - nowMinutes <= 30);
  const availability = rooms.map((room) => ({
    room,
    slots: getAvailableSlots(room, today, now.date)
      .filter((slot) => slot.end > now.time)
      .map((slot) => ({ start: slot.start < now.time ? now.time : slot.start, end: slot.end })),
  }));

  return {
    inUse,
    upcoming,
    startingSoon,
    issues: getScheduleIssues(today, now.date),
    availability,
  };
}
