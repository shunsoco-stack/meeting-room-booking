import { isFutureBooking, isValidTime } from "./dates.ts";
import type { Booking, JstNow, Room, RoomDraft, RoomKind } from "./types.ts";

export function roomKindLabel(kind: RoomKind): string {
  return kind === "meeting" ? "会議室" : "ブース";
}

export function validateRoom(
  draft: RoomDraft,
  rooms: readonly Room[],
  bookings: readonly Booking[],
  now: JstNow,
  id?: string,
): string | null {
  const name = draft.name.trim();
  if (!name || name.length > 40) return "部屋名は1〜40文字で入力してください。";

  const normalizedName = name.normalize("NFKC").toLowerCase();
  if (
    rooms.some(
      (room) =>
        room.id !== id && room.name.trim().normalize("NFKC").toLowerCase() === normalizedName,
    )
  ) {
    return `「${name}」はすでに登録されています。部屋を区別できる名前を入力してください。`;
  }
  if (draft.kind !== "meeting" && draft.kind !== "booth") {
    return "種別に会議室またはブースを選んでください。";
  }
  if (!Number.isSafeInteger(draft.capacity) || draft.capacity < 1) {
    return "定員は1以上の整数で入力してください。";
  }
  if (draft.equipment.some((item) => !item.trim() || item.trim().length > 32)) {
    return "備品名は1件につき1〜32文字で入力してください。";
  }
  if (!isValidTime(draft.opensAt) || !isValidTime(draft.closesAt)) {
    return "利用開始と利用終了をHH:MM（00:00〜23:59）で入力してください。";
  }
  if (draft.closesAt <= draft.opensAt) {
    return "利用終了は同じ日の利用開始より後の時刻にしてください。";
  }

  const affected = bookings.find(
    (booking) =>
      booking.roomId === id &&
      isFutureBooking(booking, now) &&
      (booking.start < draft.opensAt ||
        booking.end > draft.closesAt ||
        booking.attendees > draft.capacity),
  );
  if (affected) {
    return `「${affected.title}」（${affected.date} ${affected.start}〜${affected.end}、${affected.attendees}人）が変更後の利用時間または定員を超えます。先にその予約を変更してください。`;
  }
  return null;
}

export function validateRoomDeletion(
  roomId: string,
  bookings: readonly Booking[],
  now: JstNow,
): string | null {
  const remaining = bookings.filter(
    (booking) => booking.roomId === roomId && isFutureBooking(booking, now),
  );
  if (remaining.length === 0) return null;

  return `利用中または今後の予約が${remaining.length}件あります。予約を別の部屋へ移すか、取り消してから削除してください。`;
}
