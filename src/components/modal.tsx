"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import "./modal.css";

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  onCancel: () => void;
  initialFocus: RefObject<HTMLElement | null>;
  returnFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function Modal({
  open,
  title,
  description,
  onCancel,
  initialFocus,
  returnFocus,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;

    const trigger = returnFocus?.current ?? document.activeElement;
    dialog.showModal();
    initialFocus.current?.focus();

    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [initialFocus, open, returnFocus]);

  return (
    <dialog
      ref={dialogRef}
      className="mrb-modal-dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <div className="mrb-modal-content">
        <header className="mrb-modal-heading">
          <h2 id={titleId}>{title}</h2>
          {description && <p id={descriptionId}>{description}</p>}
        </header>
        {children}
      </div>
    </dialog>
  );
}
