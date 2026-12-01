module.exports = async ({ assert, test, fixtures }) => {
  const { JST, room, booking } = fixtures;
  const { bookingsForDate, getAvailableSlots, getTodayOverview, validateBooking } =
    await import("../src/lib/bookings.ts");
  const { getScheduleIssues, timesOverlap } = await import("../src/lib/conflicts.ts");
  const { roomKindLabel, validateRoom, validateRoomDeletion } = await import("../src/lib/rooms.ts");

  const booked = booking();
  const rooms = [room(), room({ id: "booth", name: "ブース", kind: "booth", capacity: 2 })];
  const bookingCases = [
    ["valid default", {}, [], undefined, true],
    ["unknown room", { roomId: "deleted" }, [], undefined, false],
    ["unsupported date", { date: "2026-02-29" }, [], undefined, false],
    ["equal start and end", { end: "10:00" }, [], undefined, false],
    ["reversed times", { end: "09:55" }, [], undefined, false],
    ["overnight", { start: "23:00", end: "00:15" }, [], undefined, false],
    ["24:00 endpoint", { end: "24:00" }, [], undefined, false],
    ["before opening", { start: "08:59" }, [], undefined, false],
    ["after closing", { end: "18:01" }, [], undefined, false],
    ["opening endpoint", { start: "09:00" }, [], undefined, true],
    ["closing endpoint", { end: "18:00" }, [], undefined, true],
    ["capacity equality", { attendees: 6 }, [], undefined, true],
    ["capacity overflow", { attendees: 7 }, [], undefined, false],
    ["booth capacity", { roomId: "booth" }, [], undefined, false],
    ["zero attendees", { attendees: 0 }, [], undefined, false],
    ["fractional attendees", { attendees: 1.5 }, [], undefined, false],
    ["blank subject", { title: "   " }, [], undefined, false],
    ["long subject", { title: "会".repeat(61) }, [], undefined, false],
    ["blank booker", { booker: "" }, [], undefined, false],
    ["long booker", { booker: "会".repeat(31) }, [], undefined, false],
    ["long note", { note: "会".repeat(161) }, [], undefined, false],
    ["identical reservation", {}, [booked], undefined, false],
    ["partial overlap", { start: "10:30", end: "11:00" }, [booked], undefined, false],
    [
      "reservation entirely contained",
      { start: "10:05", end: "10:10" },
      [booked],
      undefined,
      false,
    ],
    ["touching start endpoint", { start: "09:45", end: "10:00" }, [booked], undefined, true],
    ["touching end endpoint", { start: "10:45", end: "11:00" }, [booked], undefined, true],
    ["same time different room", { roomId: "booth", attendees: 2 }, [booked], undefined, true],
    ["same time different date", { date: "2026-12-04" }, [booked], undefined, true],
    ["reusing cancelled slot", {}, [booking({ status: "cancelled" })], undefined, true],
    ["existing edit ignores its own row", {}, [booked], booked.id, true],
  ];

  for (const [name, overrides, reservations, editId, valid] of bookingCases) {
    test(`booking validation: ${name}`, () => {
      assert.equal(
        validateBooking(booking(overrides), rooms, reservations, editId) === null,
        valid,
      );
    });
  }

  const future = booking({ start: "11:30", end: "12:15" });
  const roomCases = [
    ["valid existing settings", {}, [], "meeting-a", true],
    ["blank name", { name: "　 " }, [], "meeting-a", false],
    ["name too long", { name: "会".repeat(41) }, [], "meeting-a", false],
    ["normalized duplicate name", { name: " 会議室 Ａ " }, [], undefined, false],
    ["non-integer capacity", { capacity: 2.5 }, [], "meeting-a", false],
    ["zero capacity", { capacity: 0 }, [], "meeting-a", false],
    ["blank equipment", { equipment: ["  "] }, [], "meeting-a", false],
    ["equipment too long", { equipment: ["機".repeat(33)] }, [], "meeting-a", false],
    ["invalid room type", { kind: "other" }, [], "meeting-a", false],
    ["equal hours", { opensAt: "09:00", closesAt: "09:00" }, [], "meeting-a", false],
    ["overnight hours", { opensAt: "21:00", closesAt: "06:00" }, [], "meeting-a", false],
    ["midnight opening", { opensAt: "00:00" }, [], "meeting-a", true],
    ["capacity reduction conflicting with upcoming", { capacity: 2 }, [future], "meeting-a", false],
    [
      "shortened hours conflicting with upcoming",
      { closesAt: "12:00" },
      [future],
      "meeting-a",
      false,
    ],
    [
      "completed records can outlive shorter hours",
      { opensAt: "12:00" },
      [booked],
      "meeting-a",
      true,
    ],
    [
      "cancelled records can outlive shorter hours",
      { opensAt: "12:00" },
      [{ ...future, status: "cancelled" }],
      "meeting-a",
      true,
    ],
  ];

  for (const [name, overrides, reservations, editId, valid] of roomCases) {
    test(`room validation: ${name}`, () => {
      assert.equal(validateRoom(room(overrides), rooms, reservations, JST, editId) === null, valid);
    });
  }

  for (const [name, reservations, valid] of [
    ["empty", [], true],
    ["completed", [booked], true],
    ["finished this minute", [booking({ end: "11:00" })], true],
    ["ongoing", [booking({ end: "11:01" })], false],
    ["future", [future], false],
    ["tomorrow", [booking({ date: "2026-12-02" })], false],
    ["cancelled future", [{ ...future, status: "cancelled" }], true],
    ["future elsewhere", [{ ...future, roomId: "booth" }], true],
  ]) {
    test(`room removal: ${name} reservation`, () => {
      assert.equal(validateRoomDeletion("meeting-a", reservations, JST) === null, valid);
    });
  }

  test("room kinds have Japanese labels", () => {
    assert.equal(roomKindLabel("meeting"), "会議室");
    assert.equal(roomKindLabel("booth"), "ブース");
  });

  test("time overlap is symmetric and excludes a shared endpoint", () => {
    const first = { start: "09:30", end: "10:15" };
    const second = { start: "09:55", end: "10:00" };
    const touches = { start: "10:15", end: "11:00" };
    assert.equal(timesOverlap(first, second), true);
    assert.equal(timesOverlap(second, first), true);
    assert.equal(timesOverlap(first, touches), false);
    assert.equal(timesOverlap(touches, first), false);
  });

  test("schedule flags infer both overlapping and back-to-back active rows", () => {
    const nested = booking({ id: "nested", start: "10:15", end: "10:25" });
    const adjacent = booking({ id: "adjacent", start: "10:45", end: "11:15" });
    const cancelled = booking({ id: "cancelled", status: "cancelled" });
    const elsewhere = booking({ id: "elsewhere", roomId: "booth" });
    const otherDay = booking({ id: "another-day", date: "2026-12-02" });
    const issues = getScheduleIssues(
      [adjacent, cancelled, elsewhere, nested, otherDay, booked],
      JST.date,
    );
    assert.deepEqual(
      issues.map(({ kind, first, second }) => [kind, first.id, second.id]),
      [
        ["overlap", booked.id, nested.id],
        ["back-to-back", booked.id, adjacent.id],
      ],
    );
  });

  test("day selection includes cancelled records on that date", () => {
    const cancelled = booking({ id: "cancelled", status: "cancelled" });
    const otherDay = booking({ id: "other", date: "2026-12-02" });
    const result = bookingsForDate([otherDay, booked, cancelled], JST.date);
    assert.deepEqual(result.map(({ id }) => id).sort(), [cancelled.id, booked.id].sort());
  });

  test("an unseeded date shows the entire open period", () => {
    assert.deepEqual(getAvailableSlots(rooms[0], [booked], "2026-12-02"), [
      { start: "09:00", end: "18:00" },
    ]);
  });

  test("availability ignores cancelled and other-room rows", () => {
    const cancelled = booking({
      id: "cancelled",
      start: "11:00",
      end: "12:00",
      status: "cancelled",
    });
    const other = booking({ id: "other", roomId: "booth", start: "11:00", end: "12:00" });
    assert.deepEqual(getAvailableSlots(rooms[0], [booked, cancelled, other], JST.date), [
      { start: "09:00", end: "10:00" },
      { start: "10:45", end: "18:00" },
    ]);
  });

  test("availability coalesces both overlapping and back-to-back busy spans", () => {
    const overlap = booking({ id: "overlap", start: "10:30", end: "11:15" });
    const adjacent = booking({ id: "adjacent", start: "11:15", end: "12:00" });
    assert.deepEqual(getAvailableSlots(rooms[0], [adjacent, booked, overlap], JST.date), [
      { start: "09:00", end: "10:00" },
      { start: "12:00", end: "18:00" },
    ]);
  });

  test("availability clips records to operating hours", () => {
    const opening = booking({ id: "opening", start: "08:00", end: "09:20" });
    const closing = booking({ id: "closing", start: "17:00", end: "19:00" });
    assert.deepEqual(getAvailableSlots(rooms[0], [closing, opening], JST.date), [
      { start: "09:20", end: "17:00" },
    ]);
  });

  test("overview uses a half-open current range and inclusive 30-minute warning", () => {
    const current = booking({ id: "now", start: "11:00", end: "11:10" });
    const offset30 = booking({ id: "soon", start: "11:30", end: "12:00" });
    const offset31 = booking({ id: "later", start: "11:31", end: "12:00", roomId: "booth" });
    const finished = booking({ id: "finished", end: "11:00" });
    const cancelled = booking({
      id: "cancelled",
      start: "11:15",
      end: "11:27",
      status: "cancelled",
    });
    const result = getTodayOverview(rooms, [offset31, current, finished, cancelled, offset30], JST);
    assert.deepEqual(
      result.inUse.map(({ id }) => id),
      [current.id],
    );
    assert.deepEqual(
      result.upcoming.map(({ id }) => id),
      [offset30.id, offset31.id],
    );
    assert.deepEqual(
      result.startingSoon.map(({ id }) => id),
      [offset30.id],
    );
    assert.deepEqual(result.availability[0].slots[0], { start: "11:10", end: "11:30" });
  });
};
