"use client";

import { useState, type ReactNode } from "react";
import { getAvailableSlots } from "@/lib/bookings";
import { fromMinutes, toMinutes } from "@/lib/dates";
import type { Booking, BookingDraft } from "@/lib/types";
import { AppLink } from "./app-link";
import { useBoard } from "./board-provider";
import { BookingEditor } from "./booking-editor";
import { ConfirmDialog } from "./confirm-dialog";

type Prefill = Partial<Pick<BookingDraft, "date" | "roomId" | "start" | "end" | "attendees">>;
type Actions = {
  openNew: (prefill?: Prefill) => void;
  openEdit: (booking: Booking) => void;
  openCancel: (booking: Booking) => void;
};

export function BookingWorkspace({ children }: { children: (actions: Actions) => ReactNode }) {
  const { now, data, saveBooking, cancelBooking } = useBoard();
  const [editor, setEditor] = useState<{ draft: BookingDraft; original?: Booking } | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [notice, setNotice] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function openNew(prefill: Prefill = {}) {
    if (!data?.rooms.length || !now) return;
    const date = prefill.date || now.date;
    const attendees = prefill.attendees ?? 1;
    const requestedRoom = data.rooms.find((item) => item.id === prefill.roomId);
    const suitableRooms = data.rooms.filter((item) => item.capacity >= attendees);
    const candidates = requestedRoom
      ? [requestedRoom]
      : suitableRooms.length
        ? suitableRooms
        : data.rooms;
    const options = candidates.map((room) => ({
      room,
      slot: getAvailableSlots(room, data.bookings, date).find(
        (slot) => date !== now.date || slot.end > now.time,
      ),
    }));
    const { room, slot: nextSlot } = options.find((option) => option.slot) ?? options[0];
    const start =
      prefill.start ??
      (nextSlot && date === now.date && nextSlot.start < now.time
        ? now.time
        : (nextSlot?.start ?? room.opensAt));
    const end =
      prefill.end ??
      fromMinutes(Math.min(toMinutes(start) + 30, toMinutes(nextSlot?.end ?? room.closesAt)));
    setNotice("");
    setEditor({
      draft: {
        date,
        roomId: room.id,
        start,
        end,
        title: "",
        booker: "",
        attendees,
        note: "",
      },
    });
  }

  async function save(draft: BookingDraft) {
    const error = await saveBooking(draft, editor?.original);
    if (!error) {
      setNotice(editor?.original ? "予約を更新しました。" : "予約を登録しました。");
      setEditor(null);
    }
    return error;
  }

  async function confirmCancellation() {
    if (!cancelling || busy) return;
    setBusy(true);
    const problem = await cancelBooking(cancelling);
    setBusy(false);
    if (problem) setCancelError(problem);
    else {
      setCancelling(null);
      setNotice("予約を取り消しました。この時間は再予約できます。");
    }
  }

  return (
    <>
      {notice && (
        <p className="notice notice-success" role="status">
          {notice}
        </p>
      )}
      {children({
        openNew,
        openEdit: (original) => {
          setNotice("");
          setEditor({ draft: original, original });
        },
        openCancel: (booking) => {
          setNotice("");
          setCancelError(null);
          setCancelling(booking);
        },
      })}
      {editor && (
        <BookingEditor
          initial={editor.draft}
          original={editor.original}
          rooms={data?.rooms ?? []}
          onSave={save}
          onClose={() => setEditor(null)}
        />
      )}
      <ConfirmDialog
        open={!!cancelling}
        title="予約を取り消しますか？"
        description={
          cancelling
            ? `「${cancelling.title}」（${cancelling.date} ${cancelling.start}–${cancelling.end}）を取り消すと、この時間帯を再び予約できます。`
            : ""
        }
        confirmLabel="予約を取り消す"
        onCancel={() => setCancelling(null)}
        onConfirm={confirmCancellation}
        busy={busy}
        error={cancelError}
      />
    </>
  );
}

export function NoRooms() {
  return (
    <div className="empty-state">
      <p>部屋を登録すると予約を入力できます。</p>
      <AppLink className="text-link" href="/rooms">
        部屋・ブースの管理へ
      </AppLink>
    </div>
  );
}
