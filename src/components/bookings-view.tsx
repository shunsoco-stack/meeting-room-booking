"use client";

import { useState } from "react";
import { bookingCsvFilename, createBookingsCsv } from "@/lib/csv";
import { isValidDate } from "@/lib/dates";
import { AppLink } from "./app-link";
import { useBoard } from "./board-provider";
import { BookingWorkspace, NoRooms } from "./booking-workspace";
import { downloadFile } from "./download-file";
import { Icon } from "./icon";

export function BookingsView() {
  const { data, now, status } = useBoard();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [roomFilter, setRoomFilter] = useState("");
  const date = selectedDate ?? now?.date ?? "";
  const rooms = data?.rooms ?? [];
  const names = new Map(rooms.map((room) => [room.id, room.name]));
  const filterRoomId = roomFilter.slice(3);
  const selectedRoom =
    roomFilter.startsWith("id:") && names.has(filterRoomId) ? filterRoomId : undefined;
  const hasRemovedRooms = data?.bookings.some((booking) => !names.has(booking.roomId));
  const showRemoved = roomFilter === "removed" && hasRemovedRooms;
  const bookings = (data?.bookings ?? [])
    .filter((row) => !date || row.date === date)
    .filter((row) =>
      showRemoved ? !names.has(row.roomId) : !selectedRoom || row.roomId === selectedRoom,
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.start.localeCompare(b.start) ||
        a.title.localeCompare(b.title, "ja"),
    );

  function exportCsv() {
    downloadFile(
      createBookingsCsv(bookings, rooms),
      bookingCsvFilename(new Date()),
      "text/csv;charset=utf-8",
    );
  }

  return (
    <BookingWorkspace>
      {({ openNew, openEdit, openCancel }) => (
        <>
          <header className="page-heading">
            <div>
              <h1>予約一覧</h1>
              <p>日付や部屋で絞り込み、予約の編集・取消ができます。</p>
            </div>
            <div className="inline-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={!data}
                onClick={exportCsv}
              >
                <Icon name="download" /> CSVを書き出す
              </button>
              {!!rooms.length && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() =>
                    openNew({ date: isValidDate(date) ? date : undefined, roomId: selectedRoom })
                  }
                >
                  <Icon name="plus" /> 新規予約
                </button>
              )}
            </div>
          </header>
          {!data ? (
            <p className="panel empty-state" role="status">
              {status === "loading"
                ? "予約データを読み込んでいます。"
                : "予約データを表示できません。"}
            </p>
          ) : (
            <>
              {!rooms.length && <NoRooms />}
              <section className="panel filter-panel" aria-label="予約の絞り込み">
                <label className="field">
                  日付
                  <input
                    className="input"
                    type="date"
                    min="0001-01-01"
                    max="9999-12-31"
                    value={date}
                    onChange={(event) => setSelectedDate(event.target.value)}
                  />
                </label>
                <label className="field">
                  部屋・ブース
                  <select
                    className="input"
                    value={showRemoved ? roomFilter : selectedRoom ? "id:" + selectedRoom : ""}
                    onChange={(event) => setRoomFilter(event.target.value)}
                  >
                    <option value="">すべての部屋</option>
                    {rooms.map((room) => (
                      <option key={room.id} value={"id:" + room.id}>
                        {room.name}
                      </option>
                    ))}
                    {hasRemovedRooms && <option value="removed">削除済みの部屋</option>}
                  </select>
                </label>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setSelectedDate("");
                      setRoomFilter("");
                    }}
                    disabled={!date && !roomFilter}
                  >
                    絞り込みを解除
                  </button>
                  {isValidDate(date) && (
                    <AppLink className="text-link" href={`/bookings/${date}`}>
                      この日の空き <Icon name="arrow-right" width={16} height={16} />
                    </AppLink>
                  )}
                </div>
              </section>
              <section aria-labelledby="bookings-heading">
                <div className="section-heading">
                  <h2 id="bookings-heading">
                    予約 <span className="table-count">{bookings.length}件</span>
                  </h2>
                </div>
                {bookings.length ? (
                  <div
                    className="panel scroll-panel"
                    tabIndex={0}
                    role="region"
                    aria-label="予約の一覧表"
                  >
                    <table className="booking-table">
                      <thead>
                        <tr>
                          <th scope="col">日付・時刻</th>
                          <th scope="col">件名・予約者</th>
                          <th scope="col">部屋</th>
                          <th scope="col">状態</th>
                          <th scope="col">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((booking) => (
                          <tr
                            key={booking.id}
                            className={booking.status === "cancelled" ? "cancelled-row" : undefined}
                          >
                            <td>
                              <span className="table-date">{booking.date}</span>
                              <span className="table-note">
                                {booking.start}–{booking.end}
                              </span>
                            </td>
                            <td>
                              <strong>{booking.title}</strong>
                              <span className="table-note">
                                {booking.booker} · {booking.attendees}名
                              </span>
                              {booking.note && <span className="table-note">{booking.note}</span>}
                            </td>
                            <td>{names.get(booking.roomId) ?? "削除済みの部屋"}</td>
                            <td>
                              <span
                                className={`badge ${booking.status === "cancelled" ? "badge-neutral" : "badge-blue"}`}
                              >
                                {booking.status === "cancelled" ? "取消済み" : "予約済み"}
                              </span>
                            </td>
                            <td>
                              {booking.status === "active" && (
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="icon-button"
                                    onClick={() => openEdit(booking)}
                                    aria-label={`${booking.title}を編集`}
                                    title="編集"
                                  >
                                    <Icon name="edit" width={18} height={18} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-button"
                                    onClick={() => openCancel(booking)}
                                    aria-label={`${booking.title}を取り消す`}
                                    title="取り消す"
                                  >
                                    <Icon name="close" width={18} height={18} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="panel empty-state">絞り込み条件に一致する予約はありません。</p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </BookingWorkspace>
  );
}
