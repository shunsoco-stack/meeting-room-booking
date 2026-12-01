"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Booking, BookingDraft, Room } from "@/lib/types";
import { Icon } from "./icon";
import { Modal } from "./modal";
import "./modal.css";

type Props = {
  initial: BookingDraft;
  original?: Booking;
  rooms: Room[];
  onSave: (draft: BookingDraft) => Promise<string | null>;
  onClose: () => void;
};

export function BookingEditor({ initial, original, rooms, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(initial);
  const [attendees, setAttendees] = useState(String(initial.attendees));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const room = rooms.find((item) => item.id === draft.roomId);

  function update(field: keyof Omit<BookingDraft, "attendees">, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const problem = await onSave({ ...draft, attendees: Number(attendees) });
    if (problem) {
      setError(problem);
      setSaving(false);
      requestAnimationFrame(() => errorBox.current?.focus());
    }
  }

  return (
    <Modal
      open
      title={original ? "予約を編集" : "新規予約"}
      description="時刻は日本時間です。同じ日の中で開始・終了を指定してください。"
      initialFocus={title}
      onCancel={() => {
        if (!saving) onClose();
      }}
    >
      <form className="booking-form" onSubmit={submit} noValidate>
        <label className="field">
          件名
          <input
            className="input"
            required
            ref={title}
            value={draft.title}
            maxLength={60}
            onChange={(event) => update("title", event.target.value)}
            placeholder="例　売り場レイアウトの確認"
          />
        </label>
        <div className="form-pair">
          <label className="field">
            日付
            <input
              className="input"
              type="date"
              required
              min="0001-01-01"
              max="9999-12-31"
              value={draft.date}
              onChange={(event) => update("date", event.target.value)}
            />
          </label>
          <label className="field">
            部屋・ブース
            <select
              className="input"
              required
              value={draft.roomId}
              aria-describedby={room ? "booking-room-hint" : undefined}
              onChange={(event) => update("roomId", event.target.value)}
            >
              {!room && <option value={draft.roomId}>部屋を選択</option>}
              {rooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}（定員{item.capacity}名）
                </option>
              ))}
            </select>
          </label>
        </div>
        {room && (
          <p className="field-hint" id="booking-room-hint">
            利用可能 {room.opensAt}–{room.closesAt} · 定員{room.capacity}名
            {room.equipment.length ? ` · ${room.equipment.join("、")}` : ""}
          </p>
        )}
        <div className="form-pair">
          <label className="field">
            開始時刻
            <input
              className="input"
              type="time"
              required
              value={draft.start}
              onChange={(event) => update("start", event.target.value)}
            />
          </label>
          <label className="field">
            終了時刻
            <input
              className="input"
              type="time"
              required
              value={draft.end}
              onChange={(event) => update("end", event.target.value)}
            />
          </label>
        </div>
        <div className="form-pair">
          <label className="field">
            予約者（仮名）
            <input
              className="input"
              required
              value={draft.booker}
              maxLength={30}
              onChange={(event) => update("booker", event.target.value)}
              placeholder="例　総務担当"
            />
          </label>
          <label className="field">
            人数
            <input
              className="input"
              type="number"
              inputMode="numeric"
              required
              min="1"
              max={room?.capacity}
              value={attendees}
              onChange={(event) => {
                setAttendees(event.target.value);
                setError(null);
              }}
            />
          </label>
        </div>
        <label className="field">
          備考（任意）
          <textarea
            className="input"
            value={draft.note}
            maxLength={160}
            onChange={(event) => update("note", event.target.value)}
            rows={2}
          />
        </label>
        {error && (
          <p className="notice notice-error" role="alert" ref={errorBox} tabIndex={-1}>
            <Icon name="alert" width={18} height={18} />
            {error}
          </p>
        )}
        <div className="mrb-modal-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={saving}
            onClick={onClose}
          >
            閉じる
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={saving || !rooms.length}
          >
            {saving ? "保存中…" : "予約を保存"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
