import { fromMinutes, toMinutes } from "@/lib/dates";
import type { Booking, Room } from "@/lib/types";

export function DayTimeline({
  rooms,
  bookings,
  now,
}: {
  rooms: Room[];
  bookings: Booking[];
  now?: string;
}) {
  const roomIds = new Set(rooms.map((room) => room.id));
  const visibleBookings = bookings.filter(
    (booking) => booking.status === "active" && roomIds.has(booking.roomId),
  );
  let earliest = Math.min(...rooms.map((room) => toMinutes(room.opensAt)));
  let latest = Math.max(...rooms.map((room) => toMinutes(room.closesAt)));
  for (const booking of visibleBookings) {
    earliest = Math.min(earliest, toMinutes(booking.start));
    latest = Math.max(latest, toMinutes(booking.end));
  }
  const start = Math.floor(earliest / 60) * 60;
  const end = Math.min(1439, Math.ceil(latest / 60) * 60);
  const range = end - start;
  const step = range > 12 * 60 ? 180 : range > 6 * 60 ? 120 : 60;
  const ticks = Array.from({ length: Math.ceil(range / step) }, (_, index) => start + index * step);
  const percent = (minute: number) => `${((minute - start) / range) * 100}%`;
  const current = now ? toMinutes(now) : null;

  return (
    <div
      className="panel scroll-panel timeline-scroll"
      tabIndex={0}
      role="region"
      aria-label="部屋ごとの予約状況。横にスクロールできます。"
    >
      <div className="timeline" aria-hidden="true">
        <div className="timeline-lane">
          <span className="timeline-name">部屋・ブース</span>
          <div className="timeline-axis">
            {ticks.map((tick) => (
              <span key={tick} style={{ left: percent(tick) }}>
                {fromMinutes(tick)}
              </span>
            ))}
            <span className="timeline-last">{fromMinutes(end)}</span>
          </div>
        </div>
        {rooms.map((room) => (
          <div key={room.id} className="timeline-lane">
            <strong className="timeline-name">{room.name}</strong>
            <div className="timeline-track">
              {ticks.map((tick) => (
                <span key={tick} className="timeline-tick" style={{ left: percent(tick) }} />
              ))}
              <span
                className="timeline-open"
                style={{
                  left: percent(toMinutes(room.opensAt)),
                  right: `calc(100% - ${percent(toMinutes(room.closesAt))})`,
                }}
              />
              {visibleBookings
                .filter((booking) => booking.roomId === room.id)
                .map((booking) => (
                  <span
                    className="timeline-booking"
                    key={booking.id}
                    title={`${booking.start}–${booking.end} ${booking.title}`}
                    style={{
                      left: percent(Math.max(start, toMinutes(booking.start))),
                      right: `calc(100% - ${percent(Math.min(end, toMinutes(booking.end)))})`,
                    }}
                  >
                    {booking.title}
                  </span>
                ))}
              {current !== null && current >= start && current <= end && (
                <span className="timeline-now" style={{ left: percent(current) }} />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
