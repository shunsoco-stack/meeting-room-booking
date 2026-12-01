export type RoomKind = "meeting" | "booth";
export type BookingStatus = "active" | "cancelled";

export interface Room {
  id: string;
  name: string;
  kind: RoomKind;
  capacity: number;
  equipment: string[];
  opensAt: string;
  closesAt: string;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface Booking extends TimeSlot {
  id: string;
  roomId: string;
  date: string;
  title: string;
  booker: string;
  attendees: number;
  note: string;
  status: BookingStatus;
}

export interface BoardData {
  version: 1;
  updatedAt: string;
  rooms: Room[];
  bookings: Booking[];
}

export interface JstNow {
  date: string;
  time: string;
}

export type RoomDraft = Omit<Room, "id">;
export type BookingDraft = Omit<Booking, "id" | "status">;
