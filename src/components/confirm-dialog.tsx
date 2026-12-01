"use client";

import { useRef, type RefObject } from "react";
import { Modal } from "./modal";
import "./modal.css";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
  busy?: boolean;
  error?: string | null;
  returnFocus?: RefObject<HTMLElement | null>;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
  busy = false,
  error,
  returnFocus,
}: ConfirmDialogProps) {
  const cancelButton = useRef<HTMLButtonElement>(null);

  return (
    <Modal
      open={open}
      title={title}
      description={description}
      initialFocus={cancelButton}
      returnFocus={returnFocus}
      onCancel={() => {
        if (!busy) onCancel();
      }}
    >
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="mrb-modal-actions">
        <button
          ref={cancelButton}
          className="button button-secondary"
          type="button"
          onClick={onCancel}
          disabled={busy}
        >
          キャンセル
        </button>
        <button className="button button-danger" type="button" onClick={onConfirm} disabled={busy}>
          {busy ? "処理中…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
