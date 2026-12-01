"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getJstNow } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { commitBoard, initializeBoard, readSnapshot, STORAGE_KEY } from "@/lib/storage";
import type { BoardAction, BoardSnapshot } from "@/lib/storage";
import type { BoardData, Booking, BookingDraft, JstNow, Room, RoomDraft } from "@/lib/types";
import { downloadFile } from "./download-file";

type Revision = string | null | undefined;

type BoardState = {
  data: BoardData | null;
  now: JstNow | null;
  status: "loading" | "ready" | "blocked";
  problem: string | null;
  revision: Revision;
  canDownloadRaw: boolean;
  saveBooking: (draft: BookingDraft, original?: Booking) => Promise<string | null>;
  cancelBooking: (original: Booking) => Promise<string | null>;
  saveRoom: (draft: RoomDraft, original?: Room) => Promise<string | null>;
  removeRoom: (original: Room) => Promise<string | null>;
  replaceData: (next: BoardData, expectedRevision: Revision) => Promise<string | null>;
  resetData: (expectedRevision: Revision) => Promise<string | null>;
  downloadRaw: () => void;
};

const Context = createContext<BoardState | null>(null);
const browserStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
};

async function withBoardLock<T>(transaction: () => T): Promise<T> {
  if (navigator.locks) return navigator.locks.request(STORAGE_KEY, transaction);
  return transaction();
}

function newId() {
  return (
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("")
  );
}

export function BoardProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [now, setNow] = useState<JstNow | null>(null);

  useEffect(() => {
    let mounted = true;
    function tick() {
      const current = getJstNow(new Date());
      setNow((previous) =>
        previous?.date === current.date && previous.time === current.time ? previous : current,
      );
    }
    function refresh(event?: StorageEvent) {
      if (!event || event.key === null || event.key === STORAGE_KEY)
        setSnapshot(readSnapshot(browserStorage));
    }

    tick();
    const timer = window.setInterval(tick, 1000);
    void withBoardLock(() => initializeBoard(browserStorage, new Date())).then(
      () => {
        if (mounted) refresh();
      },
      () => {
        if (mounted) refresh();
      },
    );
    window.addEventListener("storage", refresh);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  async function apply(action: BoardAction) {
    try {
      const result = await withBoardLock(() => commitBoard(browserStorage, action, new Date()));
      setSnapshot(readSnapshot(browserStorage));
      return result.ok ? null : result.message;
    } catch {
      return "保存処理を開始できませんでした。少し待ってから、もう一度お試しください。";
    }
  }

  function replaceData(data: BoardData, expectedRevision: Revision) {
    if (expectedRevision === undefined) return Promise.resolve("現在の保存内容を確認できません。");
    return apply({ type: "replace", expectedRaw: expectedRevision, data });
  }

  const data = snapshot?.status === "ready" ? snapshot.data : null;
  const status = !snapshot ? "loading" : data ? "ready" : "blocked";
  const problem =
    snapshot && "message" in snapshot
      ? snapshot.message
      : snapshot?.status === "missing"
        ? "現在の保存先にデータがありません。バックアップ画面から復元できます。"
        : null;
  const revision = snapshot?.status !== "unavailable" ? snapshot?.raw : undefined;

  const board: BoardState = {
    data,
    now,
    status,
    problem,
    revision,
    canDownloadRaw: snapshot?.status === "corrupt",
    saveBooking: (draft, original) =>
      apply({
        type: "save-booking",
        id: original?.id ?? newId(),
        expected: original ?? null,
        draft,
      }),
    cancelBooking: (original) => apply({ type: "cancel-booking", expected: original }),
    saveRoom: (draft, original) =>
      apply({ type: "save-room", id: original?.id ?? newId(), expected: original ?? null, draft }),
    removeRoom: (original) => apply({ type: "delete-room", expected: original }),
    replaceData,
    resetData: (expectedRevision) => replaceData(createSeed(new Date()), expectedRevision),
    downloadRaw: () => {
      if (snapshot?.status === "corrupt")
        downloadFile(snapshot.raw, "予約ボード-復旧用.txt", "text/plain;charset=utf-8");
    },
  };

  return <Context.Provider value={board}>{children}</Context.Provider>;
}

export function useBoard() {
  const board = useContext(Context);
  if (!board) throw new Error("BoardProvider が必要です。");
  return board;
}
