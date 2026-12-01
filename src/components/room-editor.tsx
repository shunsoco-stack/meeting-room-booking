"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useBoard } from "@/components/board-provider";
import { Modal } from "@/components/modal";
import type { Room } from "@/lib/types";
import "./management.css";
import "./modal.css";

interface RoomEditorProps {
  original?: Room;
  onCancel: () => void;
  onSaved: () => void;
}

export function RoomEditor({ original, onCancel, onSaved }: RoomEditorProps) {
  const { saveRoom } = useBoard();
  const nameInput = useRef<HTMLInputElement>(null);
  const equipmentHint = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialEquipment = original?.equipment.join("、") ?? "";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const fields = new FormData(event.currentTarget);
    const equipmentInput = String(fields.get("equipment") ?? "");
    const equipment =
      original && equipmentInput === initialEquipment
        ? original.equipment
        : [
            ...new Set(
              equipmentInput
                .split(/[、,，]/)
                .map((item) => item.trim())
                .filter(Boolean),
            ),
          ];

    setBusy(true);
    setError(null);
    const result = await saveRoom(
      {
        name: String(fields.get("name") ?? "").trim(),
        kind: fields.get("kind") === "booth" ? "booth" : "meeting",
        capacity: Number(fields.get("capacity")),
        equipment,
        opensAt: String(fields.get("opensAt") ?? ""),
        closesAt: String(fields.get("closesAt") ?? ""),
      },
      original,
    );
    setBusy(false);

    if (result) {
      setError(result);
      return;
    }

    onSaved();
  }

  return (
    <Modal
      open
      title={original ? "部屋の設定を変更" : "部屋を追加"}
      initialFocus={nameInput}
      onCancel={() => {
        if (!busy) onCancel();
      }}
    >
      <form className="mrb-room-form" onSubmit={save} noValidate>
        <label className="field">
          <span>部屋名</span>
          <input
            ref={nameInput}
            className="input"
            name="name"
            defaultValue={original?.name}
            maxLength={40}
            autoComplete="off"
            required
          />
        </label>

        <div className="mrb-form-pair">
          <label className="field">
            <span>種別</span>
            <select className="input" name="kind" defaultValue={original?.kind ?? "meeting"}>
              <option value="meeting">会議室</option>
              <option value="booth">ブース</option>
            </select>
          </label>
          <label className="field">
            <span>定員（名）</span>
            <input
              className="input"
              name="capacity"
              type="number"
              inputMode="numeric"
              min={1}
              defaultValue={original?.capacity ?? 4}
              required
            />
          </label>
        </div>

        <div className="mrb-form-pair">
          <label className="field">
            <span>利用開始</span>
            <input
              className="input"
              name="opensAt"
              type="time"
              defaultValue={original?.opensAt ?? "09:00"}
              required
            />
          </label>
          <label className="field">
            <span>利用終了</span>
            <input
              className="input"
              name="closesAt"
              type="time"
              defaultValue={original?.closesAt ?? "18:00"}
              required
            />
          </label>
        </div>

        <label className="field">
          <span>備品（任意）</span>
          <input
            className="input"
            name="equipment"
            defaultValue={initialEquipment}
            placeholder="モニタ、ホワイトボード"
            aria-describedby={equipmentHint}
          />
          <small className="mrb-field-hint" id={equipmentHint}>
            複数あるときは「、」で区切ってください。
          </small>
        </label>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <div className="mrb-modal-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            キャンセル
          </button>
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "保存中…" : "保存"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
