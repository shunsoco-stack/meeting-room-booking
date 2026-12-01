import type { Booking, TimeSlot } from "./types.ts";

export interface ScheduleIssue {
  kind: "overlap" | "back-to-back";
  first: Booking;
  second: Booking;
}

export function timesOverlap(first: TimeSlot, second: TimeSlot): boolean {
  return (
    first.start < first.end &&
    second.start < second.end &&
    first.start < second.end &&
    second.start < first.end
  );
}

export function getScheduleIssues(bookings: readonly Booking[], date: string): ScheduleIssue[] {
  const byRoom = new Map<string, Booking[]>();
  for (const booking of bookings) {
    if (booking.date !== date || booking.status !== "active") continue;
    const roomBookings = byRoom.get(booking.roomId) ?? [];
    roomBookings.push(booking);
    byRoom.set(booking.roomId, roomBookings);
  }

  const issues: ScheduleIssue[] = [];
  for (const roomBookings of byRoom.values()) {
    roomBookings.sort((first, second) => first.start.localeCompare(second.start));

    for (const [index, first] of roomBookings.entries()) {
      for (let next = index + 1; next < roomBookings.length; next += 1) {
        const second = roomBookings[next];
        if (second.start > first.end) break;
        const kind = timesOverlap(first, second) ? "overlap" : "back-to-back";
        issues.push({ kind, first, second });
      }
    }
  }

  return issues.sort((first, second) => first.second.start.localeCompare(second.second.start));
}
