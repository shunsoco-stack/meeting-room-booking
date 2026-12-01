"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { useBoard } from "@/components/board-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { downloadFile } from "@/components/download-file";
import { Icon } from "@/components/icon";
import { parseBackup, serializeBackup } from "@/lib/backup";
import { getJstNow } from "@/lib/dates";
import type { BoardData } from "@/lib/types";
import "./management.css";

type PendingAction = { expectedRevision: string | null | undefined } & (
  { type: "import"; data: BoardData; filename: string } | { type: "reset" }
);

interface Feedback {
  type: "success" | "error";
  message: string;
}

export function BackupView() {
  const {
    data,
    now,
    status,
    problem,
    revision,
    canDownloadRaw,
    replaceData,
    resetData,
    downloadRaw,
  } = useBoard();
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const resetButton = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function exportData() {
    if (!data) return;

    const date = now?.date ?? getJstNow(new Date()).date;
    downloadFile(serializeBackup(data), `会議室予約バックアップ-${date}.json`, "application/json");
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || reading) return;

    setReading(true);
    setFeedback(null);
    setActionError(null);

    try {
      const result = parseBackup(await file.text(), new Date());
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        return;
      }

      setPending({
        type: "import",
        data: result.data,
        filename: file.name,
        expectedRevision: revision,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "ファイルを読み取れませんでした。JSONファイルをもう一度選んでください。",
      });
    } finally {
      setReading(false);
    }
  }

  async function confirmAction() {
    if (!pending || busy) return;

    setBusy(true);
    setActionError(null);
    const error =
      pending.type === "import"
        ? await replaceData(pending.data, pending.expectedRevision)
        : await resetData(pending.expectedRevision);
    setBusy(false);

    if (error) {
      setActionError(error);
      return;
    }

    setFeedback({
      type: "success",
      message:
        pending.type === "import" ? "バックアップを読み込みました。" : "既定データに戻しました。",
    });
    setPending(null);
  }

  const canRestore = status !== "loading" && revision !== undefined;
  const importAction = pending?.type === "import" ? pending : null;

  return (
    <>
      <header className="page-heading">
        <h1>バックアップ</h1>
        <p>部屋の設定と予約をまとめて保存・復元します。</p>
      </header>

      {feedback && (
        <p
          className={`notice notice-${feedback.type}`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.message}
        </p>
      )}

      {problem && (
        <section className="notice notice-error mrb-recovery" aria-labelledby="recovery-title">
          <div>
            <h2 id="recovery-title">保存データの復旧</h2>
            <p role="alert">{problem}</p>
          </div>
          {canDownloadRaw && (
            <button type="button" className="button button-secondary" onClick={downloadRaw}>
              <Icon name="download" /> 元の保存データを書き出す
            </button>
          )}
        </section>
      )}

      <div className="mrb-backup-grid">
        <section className="panel mrb-backup-card">
          <div className="mrb-icon-tile">
            <Icon name="file" />
          </div>
          <div className="mrb-card-heading">
            <h2>JSONバックアップ</h2>
            <p>部屋の設定と取消済みを含む予約を保存します。別のブラウザへ移すときにも使えます。</p>
          </div>
          <div className="mrb-backup-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={status !== "ready"}
              onClick={exportData}
            >
              <Icon name="download" /> バックアップを書き出す（JSON）
            </button>
            <div className="mrb-file-field">
              <input
                ref={fileInput}
                type="file"
                id={fileId}
                className="visually-hidden mrb-file-input"
                accept=".json,application/json"
                disabled={!canRestore || reading}
                onChange={readFile}
              />
              <label htmlFor={fileId} className="button button-secondary mrb-file-label">
                <Icon name="upload" /> バックアップを読み込む（JSON）
              </label>
            </div>
            {reading && <span role="status">内容を確認しています…</span>}
          </div>
        </section>

        <section className="panel mrb-backup-card">
          <div className="mrb-icon-tile mrb-reset-tile">
            <Icon name="reset" />
          </div>
          <div className="mrb-card-heading">
            <h2>既定データに戻す</h2>
            <p>
              現在の予約と部屋の設定を、操作した日の日本時間に合わせたデモデータに置き換えます。
            </p>
          </div>
          <div className="mrb-backup-actions">
            <button
              ref={resetButton}
              type="button"
              className="button button-secondary mrb-reset-button"
              disabled={!canRestore || reading}
              onClick={() => {
                setFeedback(null);
                setActionError(null);
                setPending({ type: "reset", expectedRevision: revision });
              }}
            >
              <Icon name="reset" /> 既定データに戻す
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={importAction ? "バックアップを読み込みますか？" : "既定データに戻しますか？"}
        description={
          importAction
            ? `「${importAction.filename}」の部屋${importAction.data.rooms.length}件と予約${importAction.data.bookings.length}件で、現在のデータを置き換えます。`
            : "現在の予約と部屋の設定を既定のデモデータで置き換えます。"
        }
        confirmLabel={importAction ? "読み込む" : "既定データに戻す"}
        onCancel={() => setPending(null)}
        onConfirm={confirmAction}
        busy={busy}
        error={actionError}
        returnFocus={importAction ? fileInput : resetButton}
      />
    </>
  );
}
