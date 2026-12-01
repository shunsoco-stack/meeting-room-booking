import { isBoardData } from "./backup.ts";
import { validateBooking } from "./bookings.ts";
import { getJstNow } from "./dates.ts";
import { validateRoom, validateRoomDeletion } from "./rooms.ts";
import { createSeed } from "./seed.ts";
import type { BoardData, Booking, BookingDraft, Room, RoomDraft } from "./types.ts";

export const STORAGE_KEY = "mrb:v1";
export const RECOVERY_KEY_PREFIX = "mrb:v1:recovery:";

type BoardStorage = Pick<Storage, "getItem" | "setItem">;

export type ReadySnapshot = { status: "ready"; raw: string; data: BoardData };

export type BoardSnapshot =
  | ReadySnapshot
  | { status: "missing"; raw: null }
  | { status: "corrupt"; raw: string; message: string }
  | { status: "unavailable"; raw: null; message: string };

export type BoardAction =
  | { type: "save-booking"; id: string; expected: Booking | null; draft: BookingDraft }
  | { type: "cancel-booking"; expected: Booking }
  | { type: "save-room"; id: string; expected: Room | null; draft: RoomDraft }
  | { type: "delete-room"; expected: Room }
  | { type: "replace"; expectedRaw: string | null; data: BoardData };

export type CommitResult =
  { ok: true; snapshot: ReadySnapshot } | { ok: false; snapshot: BoardSnapshot; message: string };

const inaccessible = "端末の保存領域にアクセスできません。ブラウザーの設定を確認してください。";
const writeFailed =
  "保存できませんでした。端末の空き容量やブラウザーの設定を確認し、もう一度お試しください。";
const staleBooking =
  "この予約は開いた後に変更されました。フォームを閉じ、最新の内容を開き直してください。";
const staleRoom =
  "この部屋は開いた後に変更されました。フォームを閉じ、最新の内容を開き直してください。";

export function readSnapshot(storage: BoardStorage): BoardSnapshot {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unavailable", raw: null, message: inaccessible };
  }

  if (raw === null) return { status: "missing", raw };

  try {
    const data: unknown = JSON.parse(raw);
    if (isBoardData(data)) return { status: "ready", raw, data };
  } catch {
    // Keep the original value available for download or explicit recovery.
  }

  return {
    status: "corrupt",
    raw,
    message:
      "保存データを読み取れません。元のデータは保持しています。「バックアップ」で復旧できます。",
  };
}

export function initializeBoard(storage: BoardStorage, now: Date): BoardSnapshot {
  const snapshot = readSnapshot(storage);
  if (snapshot.status !== "missing") return snapshot;

  const data = createSeed(now);
  const raw = JSON.stringify(data);
  try {
    storage.setItem(STORAGE_KEY, raw);
  } catch {
    return { status: "unavailable", raw: null, message: writeFailed };
  }
  return { status: "ready", raw, data };
}

// Compare the edited entity against the original, while keeping unrelated edits from other tabs.
function matches<T>(current: T | undefined, expected: T | null): boolean {
  return expected === null
    ? current === undefined
    : JSON.stringify(current) === JSON.stringify(expected);
}

function replaceEntity<T extends { id: string }>(items: T[], item: T): T[] {
  if (!items.some(({ id }) => id === item.id)) return [...items, item];
  return items.map((current) => (current.id === item.id ? item : current));
}

function applyAction(
  data: BoardData,
  action: Exclude<BoardAction, { type: "replace" }>,
  now: Date,
): BoardData | string {
  switch (action.type) {
    case "save-booking": {
      const { id, draft, expected } = action;
      const current = data.bookings.find((booking) => booking.id === id);
      if (!matches(current, expected) || current?.status === "cancelled") return staleBooking;

      const error = validateBooking(draft, data.rooms, data.bookings, id);
      if (error) return error;
      const booking: Booking = {
        ...draft,
        title: draft.title.trim(),
        booker: draft.booker.trim(),
        note: draft.note.trim(),
        id,
        status: "active",
      };
      return { ...data, bookings: replaceEntity(data.bookings, booking) };
    }
    case "cancel-booking": {
      const { expected } = action;
      const current = data.bookings.find((booking) => booking.id === expected.id);
      if (!current || current.status === "cancelled" || !matches(current, expected))
        return staleBooking;
      return {
        ...data,
        bookings: replaceEntity(data.bookings, { ...current, status: "cancelled" }),
      };
    }
    case "save-room": {
      const { id, draft, expected } = action;
      const current = data.rooms.find((room) => room.id === id);
      if (!matches(current, expected)) return staleRoom;

      const error = validateRoom(draft, data.rooms, data.bookings, getJstNow(now), id);
      if (error) return error;
      const room: Room = {
        ...draft,
        name: draft.name.trim(),
        equipment: draft.equipment.map((entry) => entry.trim()).filter(Boolean),
        id,
      };
      return { ...data, rooms: replaceEntity(data.rooms, room) };
    }
    case "delete-room": {
      const { expected } = action;
      const current = data.rooms.find((room) => room.id === expected.id);
      if (!current || !matches(current, expected)) return staleRoom;

      const error = validateRoomDeletion(expected.id, data.bookings, getJstNow(now));
      if (error) return error;
      return { ...data, rooms: data.rooms.filter(({ id }) => id !== expected.id) };
    }
  }
}

function preserveCorruptBackup(storage: BoardStorage, raw: string): void {
  for (let index = 1; ; index += 1) {
    const key = RECOVERY_KEY_PREFIX + index;
    const saved = storage.getItem(key);
    if (saved === raw) return;
    if (saved === null) {
      storage.setItem(key, raw);
      return;
    }
  }
}

export function commitBoard(storage: BoardStorage, action: BoardAction, now: Date): CommitResult {
  const snapshot = readSnapshot(storage);
  const failure = (message: string): CommitResult => ({ ok: false, snapshot, message });
  if (snapshot.status === "unavailable") return failure(snapshot.message);

  let result: BoardData | string;
  if (action.type === "replace") {
    if (snapshot.raw !== action.expectedRaw) {
      return failure(
        "データが別のタブで変更されました。最新の状態を確認してから操作してください。",
      );
    }
    result = action.data;
  } else {
    if (snapshot.status !== "ready") {
      return failure(
        snapshot.status === "corrupt"
          ? snapshot.message
          : "保存データが見つかりません。画面を再読み込みしてください。",
      );
    }
    result = applyAction(snapshot.data, action, now);
  }

  if (typeof result === "string") return failure(result);
  if (!isBoardData(result)) return failure("保存データの内容が正しくありません。");

  // A corrected device clock must not invalidate or roll back a known valid save.
  const previous =
    snapshot.status === "ready" ? Date.parse(snapshot.data.updatedAt) : Number.NEGATIVE_INFINITY;
  const data = {
    ...result,
    updatedAt: new Date(
      Math.max(previous, Date.parse(result.updatedAt), now.getTime()),
    ).toISOString(),
  };
  const raw = JSON.stringify(data);
  try {
    if (snapshot.status === "corrupt") preserveCorruptBackup(storage, snapshot.raw);
    storage.setItem(STORAGE_KEY, raw);
  } catch {
    return failure(writeFailed);
  }
  return { ok: true, snapshot: { status: "ready", raw, data } };
}
