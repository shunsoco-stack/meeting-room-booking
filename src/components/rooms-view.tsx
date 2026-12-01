"use client";

import { useRef, useState } from "react";
import { AppLink } from "@/components/app-link";
import { useBoard } from "@/components/board-provider";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Icon } from "@/components/icon";
import { RoomEditor } from "@/components/room-editor";
import { roomKindLabel } from "@/lib/rooms";
import type { Room } from "@/lib/types";
import "./management.css";

interface RoomCardProps {
  room: Room;
  edit: () => void;
  remove: () => void;
}

function RoomCard({ room, edit, remove }: RoomCardProps) {
  const isBooth = room.kind === "booth";

  return (
    <article className="panel mrb-room-card">
      <div className="mrb-room-title">
        <div className={`mrb-icon-tile ${isBooth ? "mrb-booth-tile" : ""}`}>
          <Icon name={isBooth ? "booth" : "rooms"} />
        </div>
        <div className="mrb-room-name">
          <span className={`badge ${isBooth ? "badge-green" : "badge-blue"}`}>
            {roomKindLabel(room.kind)}
          </span>
          <h2>{room.name}</h2>
        </div>
      </div>

      <dl className="mrb-room-facts">
        <div>
          <dt>
            <Icon name="users" /> 定員
          </dt>
          <dd>{room.capacity}名</dd>
        </div>
        <div>
          <dt>
            <Icon name="clock" /> 利用可能時間
          </dt>
          <dd>
            <time>{room.opensAt}</time>–<time>{room.closesAt}</time>
          </dd>
        </div>
      </dl>

      <div className="mrb-equipment">
        <h3>備品</h3>
        {room.equipment.length ? (
          <ul className="mrb-equipment-list">
            {room.equipment.map((item) => (
              <li className="badge badge-neutral" key={item}>
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p>登録なし</p>
        )}
      </div>

      <div className="mrb-room-actions">
        <button
          type="button"
          className="button button-secondary"
          aria-label={`${room.name}を変更`}
          onClick={edit}
        >
          <Icon name="edit" /> 変更
        </button>
        <button
          type="button"
          className="icon-button mrb-remove-button"
          aria-label={`${room.name}を削除`}
          onClick={remove}
        >
          <Icon name="trash" />
        </button>
      </div>
    </article>
  );
}

export function RoomsView() {
  const { data, status, removeRoom } = useBoard();
  const addButton = useRef<HTMLButtonElement>(null);
  const [editor, setEditor] = useState<{ original?: Room } | null>(null);
  const [target, setTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function confirmDelete() {
    if (!target || deleting) return;
    setDeleting(true);
    const error = await removeRoom(target);
    setDeleting(false);

    if (error) {
      setDeleteError(error);
      return;
    }

    setMessage(`「${target.name}」を削除しました。`);
    setTarget(null);
    requestAnimationFrame(() => addButton.current?.focus());
  }

  const rooms = data?.rooms ?? [];

  return (
    <>
      <header className="page-heading mrb-heading-with-action">
        <div>
          <h1>部屋・ブース</h1>
          <p>定員や備品、利用できる時間を管理します。</p>
        </div>
        <button
          ref={addButton}
          type="button"
          className="button button-primary"
          disabled={status !== "ready"}
          onClick={() => {
            setMessage(null);
            setEditor({});
          }}
        >
          <Icon name="plus" /> 部屋を追加
        </button>
      </header>

      {message && (
        <p className="notice notice-success" role="status">
          {message}
        </p>
      )}

      {status === "loading" && (
        <p className="empty-state" role="status">
          部屋を読み込んでいます…
        </p>
      )}
      {status === "blocked" && (
        <p className="empty-state">
          <AppLink href="/backup">バックアップ画面でデータを復旧する</AppLink>
        </p>
      )}
      {status === "ready" &&
        (rooms.length ? (
          <div className="mrb-room-grid">
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                edit={() => {
                  setMessage(null);
                  setEditor({ original: room });
                }}
                remove={() => {
                  setMessage(null);
                  setDeleteError(null);
                  setTarget(room);
                }}
              />
            ))}
          </div>
        ) : (
          <div className="panel empty-state">「部屋を追加」から最初の部屋を登録できます。</div>
        ))}

      {editor && (
        <RoomEditor
          original={editor.original}
          onCancel={() => setEditor(null)}
          onSaved={() => {
            setMessage(editor.original ? "部屋の設定を更新しました。" : "部屋を追加しました。");
            setEditor(null);
          }}
        />
      )}

      <ConfirmDialog
        open={target !== null}
        title="部屋を削除しますか？"
        description={`「${target?.name ?? ""}」を利用先から外します。利用中または今後の予約があるときは、先に予約を変更または取り消してください。`}
        confirmLabel="部屋を削除"
        onCancel={() => setTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        error={deleteError}
      />
    </>
  );
}
