"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { getAvailableSlots } from "@/lib/bookings";
import { formatDate, isValidDate, shiftDate } from "@/lib/dates";
import { roomKindLabel } from "@/lib/rooms";
import type { Booking, Room, TimeSlot } from "@/lib/types";
import { AppLink } from "./app-link";
import { useBoard } from "./board-provider";
import { BookingWorkspace, NoRooms } from "./booking-workspace";
import { DayTimeline } from "./day-timeline";
import { Icon } from "./icon";

function subscribeToPath(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}
function readDatePath() {
  return window.location.pathname.split("/")[2] ?? "";
}

function DayPicker({ date }: { date: string }) {
  const [draft, setDraft] = useState(date);
  const previous = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  const { now } = useBoard();

  function changeDate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Document navigation uses the same cached shell when offline.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (isValidDate(draft)) window.location.assign(`/bookings/${draft}`);
  }

  return (
    <form className="panel day-picker" onSubmit={changeDate}>
      {previous ? (
        <AppLink
          className="icon-button button-secondary"
          href={`/bookings/${previous}`}
          aria-label="前の日"
        >
          <Icon name="arrow-left" />
        </AppLink>
      ) : (
        <button className="icon-button button-secondary" type="button" aria-label="前の日" disabled>
          <Icon name="arrow-left" />
        </button>
      )}
      <label className="visually-hidden" htmlFor="day-date">
        表示する日付
      </label>
      <input
        className="input"
        id="day-date"
        type="date"
        required
        min="0001-01-01"
        max="9999-12-31"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <button
        className="button button-secondary"
        type="submit"
        disabled={!isValidDate(draft) || draft === date}
      >
        表示
      </button>
      {next ? (
        <AppLink
          className="icon-button button-secondary"
          href={`/bookings/${next}`}
          aria-label="翌日"
        >
          <Icon name="arrow-right" />
        </AppLink>
      ) : (
        <button className="icon-button button-secondary" type="button" aria-label="翌日" disabled>
          <Icon name="arrow-right" />
        </button>
      )}
      {now?.date && now.date !== date && (
        <AppLink className="text-link" href={`/bookings/${now.date}`}>
          今日に戻る
        </AppLink>
      )}
    </form>
  );
}

type ScheduleProps = {
  room: Room;
  slots: TimeSlot[];
  bookings: Booking[];
  onSlot: (slot: TimeSlot) => void;
  onEdit: (booking: Booking) => void;
  onCancel: (booking: Booking) => void;
};

function RoomSchedule({ room, slots, bookings, onSlot, onEdit, onCancel }: ScheduleProps) {
  return (
    <article className="panel day-room">
      <div className="day-room-head">
        <div className="room-identity">
          <span className={`room-symbol room-${room.kind}`}>
            <Icon name={room.kind === "booth" ? "booth" : "rooms"} />
          </span>
          <div>
            <h3>{room.name}</h3>
            <p>
              {roomKindLabel(room.kind)} · 定員{room.capacity}名
              {room.equipment.length ? ` · ${room.equipment.join("、")}` : ""}
            </p>
          </div>
        </div>
        <span className="badge badge-neutral">
          {room.opensAt}–{room.closesAt}
        </span>
      </div>
      <div className="day-room-slots">
        <h4>空き枠</h4>
        {slots.length ? (
          <div className="slot-list">
            {slots.map((slot) => (
              <button
                type="button"
                className="slot-button"
                key={slot.start}
                onClick={() => onSlot(slot)}
                aria-label={`${room.name} ${slot.start}から${slot.end}の空き枠を予約`}
              >
                {slot.start}–{slot.end} <Icon name="plus" width={15} height={15} />
              </button>
            ))}
          </div>
        ) : (
          <p className="field-hint">空き枠はありません。</p>
        )}
      </div>
      <ul className="day-room-bookings" aria-label={`${room.name}の予約`}>
        {bookings.map((booking) => (
          <li key={booking.id}>
            <span className="usage-time">
              {booking.start}–{booking.end}
            </span>
            <div>
              <strong>{booking.title}</strong>
              <p>
                {booking.booker} · {booking.attendees}名{booking.note ? ` · ${booking.note}` : ""}
              </p>
            </div>
            {booking.status === "cancelled" ? (
              <span className="badge badge-neutral">取消済み</span>
            ) : (
              <div className="table-actions">
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => onEdit(booking)}
                  aria-label={`${booking.title}を編集`}
                  title="編集"
                >
                  <Icon name="edit" width={18} height={18} />
                </button>
                <button
                  className="icon-button"
                  type="button"
                  onClick={() => onCancel(booking)}
                  aria-label={`${booking.title}を取り消す`}
                  title="取り消す"
                >
                  <Icon name="close" width={18} height={18} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}

export function DailyBoard() {
  // The worker can return a cached document for a different date. Read the address after hydration.
  const date = useSyncExternalStore(subscribeToPath, readDatePath, () => null);
  const { data, now, status } = useBoard();
  const [capacity, setCapacity] = useState("");
  const [equipment, setEquipment] = useState("");

  if (date === null)
    return (
      <p className="panel empty-state" role="status">
        日別の空きを読み込んでいます。
      </p>
    );
  if (!isValidDate(date)) {
    return (
      <>
        <header className="page-heading">
          <div>
            <h1>日別の空き</h1>
            <p>日付を YYYY-MM-DD 形式で指定してください。</p>
          </div>
        </header>
        <AppLink
          className="button button-secondary"
          href={now ? `/bookings/${now.date}` : "/bookings"}
        >
          日付を選び直す
        </AppLink>
      </>
    );
  }

  const rooms = data?.rooms ?? [];
  const equipmentList = [...new Set(rooms.flatMap((room) => room.equipment))].sort((a, b) =>
    a.localeCompare(b, "ja"),
  );
  const attendees = Math.max(1, Math.ceil(Number(capacity)));
  const matchingRooms = rooms.filter(
    (room) => room.capacity >= attendees && (!equipment || room.equipment.includes(equipment)),
  );
  const bookings = (data?.bookings ?? [])
    .filter((booking) => booking.date === date)
    .sort((a, b) => a.start.localeCompare(b.start));
  const removed = bookings.filter((booking) => !rooms.some((room) => room.id === booking.roomId));

  return (
    <BookingWorkspace>
      {({ openNew, openEdit, openCancel }) => (
        <>
          <header className="page-heading">
            <div>
              <h1>日別の空き</h1>
              <p>
                <time dateTime={date}>{formatDate(date)}</time> · 空き枠を選んで予約
              </p>
            </div>
            {!!rooms.length && (
              <button
                className="button button-primary"
                type="button"
                onClick={() => openNew({ date })}
              >
                <Icon name="plus" /> 新規予約
              </button>
            )}
          </header>
          <DayPicker key={date} date={date} />
          {!data ? (
            <p className="panel empty-state" role="status">
              {status === "loading"
                ? "予約データを読み込んでいます。"
                : "予約データを表示できません。"}
            </p>
          ) : (
            <>
              {rooms.length ? (
                <>
                  <section className="panel filter-panel" aria-label="部屋の絞り込み">
                    <label className="field">
                      必要な人数
                      <input
                        className="input"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        value={capacity}
                        onChange={(event) => setCapacity(event.target.value)}
                        placeholder="指定なし"
                      />
                    </label>
                    <label className="field">
                      必要な備品
                      <select
                        className="input"
                        value={equipment}
                        onChange={(event) => setEquipment(event.target.value)}
                      >
                        <option value="">指定なし</option>
                        {equipmentList.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                  </section>
                  <div className="section-heading">
                    <h2>部屋ごとの時間帯</h2>
                    <div className="timeline-legend">
                      <span>利用可能</span>
                      <span>予約済み</span>
                      {date === now?.date && <span>現在時刻</span>}
                    </div>
                  </div>
                  {matchingRooms.length ? (
                    <>
                      <DayTimeline
                        rooms={matchingRooms}
                        bookings={bookings}
                        now={date === now?.date ? now.time : undefined}
                      />
                      <div className="day-room-list">
                        {matchingRooms.map((room) => (
                          <RoomSchedule
                            key={room.id}
                            room={room}
                            slots={getAvailableSlots(room, bookings, date)}
                            bookings={bookings.filter((booking) => booking.roomId === room.id)}
                            onSlot={(slot) =>
                              openNew({ date, roomId: room.id, attendees, ...slot })
                            }
                            onEdit={openEdit}
                            onCancel={openCancel}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="panel empty-state">人数と備品の条件に合う部屋がありません。</p>
                  )}
                </>
              ) : (
                <NoRooms />
              )}
              {!!removed.length && (
                <section className="panel day-room removed-rooms">
                  <div className="day-room-head">
                    <h2>削除済みの部屋の予約履歴</h2>
                  </div>
                  <ul className="day-room-bookings">
                    {removed.map((booking) => (
                      <li key={booking.id}>
                        <span className="usage-time">
                          {booking.start}–{booking.end}
                        </span>
                        <div>
                          <strong>{booking.title}</strong>
                          <p>
                            {booking.booker} · {booking.attendees}名
                          </p>
                        </div>
                        <span className="badge badge-neutral">
                          {booking.status === "cancelled" ? "取消済み" : "履歴"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      )}
    </BookingWorkspace>
  );
}
