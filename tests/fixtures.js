const NOW = new Date("2026-12-01T02:00:00.000Z");
const JST = { date: "2026-12-01", time: "11:00" };

function room(overrides = {}) {
  return {
    id: "meeting-a",
    name: "会議室 A",
    kind: "meeting",
    capacity: 6,
    equipment: ["モニタ"],
    opensAt: "09:00",
    closesAt: "18:00",
    ...overrides,
  };
}

function booking(overrides = {}) {
  return {
    id: "reservation-a",
    roomId: "meeting-a",
    date: "2026-12-01",
    start: "10:00",
    end: "10:45",
    title: "展示の準備",
    booker: "青木",
    attendees: 3,
    note: "資料を共有",
    status: "active",
    ...overrides,
  };
}

function board(overrides = {}) {
  return {
    version: 1,
    updatedAt: NOW.toISOString(),
    rooms: [room()],
    bookings: [booking()],
    ...overrides,
  };
}

function memoryStorage(entries = {}, { failRead = false, failWrite = () => false } = {}) {
  const values = new Map(Object.entries(entries));
  const writes = [];
  return {
    values,
    writes,
    getItem(key) {
      if (failRead) throw new Error("Access refused");
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      if (failWrite(key)) throw new Error("Quota exceeded");
      writes.push([key, value]);
      values.set(key, value);
    },
  };
}

module.exports = { NOW, JST, room, booking, board, memoryStorage };
