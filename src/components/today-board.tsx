"use client";

import { getTodayOverview } from "@/lib/bookings";
import { formatDate } from "@/lib/dates";
import type { Booking, Room } from "@/lib/types";
import { AppLink } from "./app-link";
import { useBoard } from "./board-provider";
import { BookingWorkspace, NoRooms } from "./booking-workspace";
import { Icon, type IconName } from "./icon";

function UsageRows({
  bookings,
  rooms,
  empty,
  startingSoon,
}: {
  bookings: Booking[];
  rooms: Room[];
  empty: string;
  startingSoon?: Booking[];
}) {
  if (!bookings.length) return <p className="empty-state">{empty}</p>;
  return (
    <ul className="usage-rows">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <div>
            <strong>{booking.title}</strong>
            <p>{rooms.find((room) => room.id === booking.roomId)?.name ?? "削除済みの部屋"}</p>
          </div>
          <div className="usage-meta">
            <span className="usage-time">
              {booking.start}–{booking.end}
            </span>
            {startingSoon?.some((item) => item.id === booking.id) && (
              <span className="badge badge-amber">まもなく開始</span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
  detail,
}: {
  icon: IconName;
  label: string;
  value: number;
  tone: string;
  detail: string;
}) {
  return (
    <div className="panel metric">
      <span className={`metric-icon metric-${tone}`}>
        <Icon name={icon} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong> <small>{detail}</small>
      </div>
    </div>
  );
}

export function TodayBoard() {
  const { data, now, status } = useBoard();
  const overview = data && now ? getTodayOverview(data.rooms, data.bookings, now) : null;
  const dailyHref = now ? `/bookings/${now.date}` : "/bookings";

  return (
    <BookingWorkspace>
      {({ openNew }) => (
        <div className="today-board">
          <section className="today-hero" aria-labelledby="today-heading">
            <div className="hero-decoration" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="hero-copy">
              <p className="hero-date">
                <Icon name="calendar" width={17} height={17} />{" "}
                {now ? formatDate(now.date) : "日本時間"}
              </p>
              <h1 id="today-heading">今日の見通し</h1>
              <p>会議室とブースの利用状況・次の予約・空き枠</p>
            </div>
            <div className="hero-actions">
              {!!data?.rooms.length && (
                <button className="button hero-primary" type="button" onClick={() => openNew()}>
                  <Icon name="plus" /> 新規予約
                </button>
              )}
              <AppLink className="button hero-secondary" href={dailyHref}>
                日別の空きを見る <Icon name="arrow-right" width={17} height={17} />
              </AppLink>
            </div>
          </section>
          {!data || !now || !overview ? (
            <p className="panel empty-state" role="status">
              {status === "loading"
                ? "予約データを読み込んでいます。"
                : "予約データを表示できません。"}
            </p>
          ) : (
            <>
              <div className="metrics" aria-label="今日の集計">
                <Metric
                  label="利用中"
                  icon="rooms"
                  value={new Set(overview.inUse.map((item) => item.roomId)).size}
                  tone="blue"
                  detail={`/ ${data.rooms.length} 室`}
                />
                <Metric
                  label="30分以内に開始"
                  icon="clock"
                  value={overview.startingSoon.length}
                  tone="amber"
                  detail="件"
                />
                <Metric
                  label="空きのある部屋"
                  icon="check"
                  value={overview.availability.filter((entry) => entry.slots.length).length}
                  tone="green"
                  detail="室"
                />
                <Metric
                  label="重複・連続"
                  icon="alert"
                  value={overview.issues.length}
                  tone="violet"
                  detail="件"
                />
              </div>

              <section className="availability-section" aria-labelledby="today-availability">
                <div className="section-heading">
                  <div>
                    <h2 id="today-availability">今日の空き枠</h2>
                    <p>現在時刻から利用できる枠</p>
                  </div>
                  <AppLink href={dailyHref} className="text-link">
                    すべての枠 <Icon name="arrow-right" width={16} height={16} />
                  </AppLink>
                </div>
                {overview.availability.length ? (
                  <div className="panel availability-list">
                    {overview.availability.map(({ room, slots }) => (
                      <div className="availability-row" key={room.id}>
                        <div className="room-identity">
                          <span className={`room-symbol room-${room.kind}`}>
                            <Icon name={room.kind === "booth" ? "booth" : "rooms"} />
                          </span>
                          <div>
                            <h3>{room.name}</h3>
                            <p>
                              {room.capacity}名
                              {room.equipment.length ? ` · ${room.equipment.join("、")}` : ""}
                            </p>
                          </div>
                        </div>
                        <div className="slot-list">
                          {slots.slice(0, 3).map((slot) => (
                            <button
                              key={slot.start}
                              className="slot-button"
                              type="button"
                              onClick={() => openNew({ date: now.date, roomId: room.id, ...slot })}
                              aria-label={`${room.name} ${slot.start}から${slot.end}の空き枠を予約`}
                            >
                              {slot.start}–{slot.end} <Icon name="plus" width={15} height={15} />
                            </button>
                          ))}
                          {!slots.length && (
                            <span className="badge badge-neutral">残りの空きなし</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="panel">
                    <NoRooms />
                  </div>
                )}
              </section>

              <div className="today-details">
                <section className="panel detail-card">
                  <h2>
                    <Icon name="rooms" /> 利用中
                  </h2>
                  <UsageRows
                    bookings={overview.inUse}
                    rooms={data.rooms}
                    empty="現在利用中の部屋はありません。"
                  />
                </section>
                <section className="panel detail-card">
                  <h2>
                    <Icon name="clock" /> 次の予約
                  </h2>
                  <UsageRows
                    bookings={overview.upcoming.slice(0, 4)}
                    startingSoon={overview.startingSoon}
                    rooms={data.rooms}
                    empty="今日の次の予約はありません。"
                  />
                </section>
                <section className="panel detail-card">
                  <h2>
                    <Icon name="alert" /> 重複・連続
                  </h2>
                  {overview.issues.length ? (
                    <ul className="usage-rows issues">
                      {overview.issues.map(({ kind, first, second }) => (
                        <li key={`${first.id}-${second.id}`}>
                          <div>
                            <strong>
                              {first.title} → {second.title}
                            </strong>
                            <p>
                              {data.rooms.find((room) => room.id === second.roomId)?.name ??
                                "削除済みの部屋"}{" "}
                              · {second.start}
                            </p>
                          </div>
                          <span
                            className={`badge ${kind === "overlap" ? "badge-red" : "badge-amber"}`}
                          >
                            {kind === "overlap" ? "重複" : "連続"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="empty-state">今日の重複・連続予約はありません。</p>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      )}
    </BookingWorkspace>
  );
}
