module.exports = async ({ assert, test }) => {
  const { getAvailableSlots, getTodayOverview, validateBooking } =
    await import("../src/lib/bookings.ts");
  const { addDays, getJstNow, toMinutes } = await import("../src/lib/dates.ts");
  const { createSeed } = await import("../src/lib/seed.ts");
  const { isBoardData } = await import("../src/lib/backup.ts");

  for (const [name, utc, hasCurrent, hasUpcoming, hasAvailability] of [
    ["early midnight", "2026-11-30T15:00:00.000Z", true, true, true],
    ["late midnight", "2026-11-30T15:47:00.000Z", true, true, true],
    ["morning", "2026-12-01T00:30:00.000Z", true, true, true],
    ["midday", "2026-12-01T03:20:00.000Z", true, true, true],
    ["evening", "2026-12-01T11:43:00.000Z", true, true, true],
    ["final usable minute", "2026-12-01T14:58:00.000Z", true, false, true],
    ["last minute", "2026-12-01T14:59:00.000Z", false, false, false],
    ["leap day", "2024-02-29T06:12:00.000Z", true, true, true],
    ["year rollover", "2026-12-31T15:10:00.000Z", true, true, true],
  ]) {
    test(`seed scene: ${name}`, () => {
      const now = new Date(utc);
      const today = getJstNow(now);
      const seed = createSeed(now);
      const dashboard = getTodayOverview(seed.rooms, seed.bookings, today);
      const tomorrow = addDays(today.date, 1);
      assert.equal(isBoardData(seed), true);
      assert.equal(seed.updatedAt, utc);
      assert.ok(
        seed.rooms.some((room) => getAvailableSlots(room, seed.bookings, tomorrow).length > 0),
      );
      assert.ok(seed.bookings.some((row) => row.date === tomorrow));
      assert.ok(seed.bookings.some((row) => row.date < today.date && row.status === "cancelled"));
      assert.ok(dashboard.issues.some(({ kind }) => kind === "back-to-back"));
      assert.equal(dashboard.inUse.length > 0, hasCurrent);
      assert.equal(dashboard.upcoming.length > 0, hasUpcoming);
      assert.equal(
        dashboard.availability.some(({ slots }) => slots.length > 0),
        hasAvailability,
      );
    });
  }

  test("seed mixes room sizes, kinds and equipment", () => {
    const { rooms } = createSeed(new Date("2026-12-01T03:20:00.000Z"));
    const meetings = rooms.filter(({ kind }) => kind === "meeting");
    const booths = rooms.filter(({ kind }) => kind === "booth");
    assert.ok(meetings.length >= 2 && meetings.length <= 3);
    assert.ok(booths.length >= 1 && booths.length <= 2);
    assert.ok(new Set(rooms.map(({ capacity }) => capacity)).size >= 3);
    assert.ok(new Set(rooms.map(({ equipment }) => equipment.join(","))).size >= 3);
  });

  test("seed has varied durations, starts, people, subjects and notes", () => {
    const { bookings } = createSeed(new Date("2026-12-01T03:20:00.000Z"));
    const durations = bookings.map(({ start, end }) => toMinutes(end) - toMinutes(start));
    assert.ok(new Set(durations).size >= 4);
    assert.ok(new Set(bookings.map(({ start }) => start.slice(-2))).size >= 4);
    assert.ok(new Set(bookings.map(({ booker }) => booker)).size >= 4);
    assert.ok(new Set(bookings.map(({ title }) => title)).size >= 10);
    assert.ok(new Set(bookings.map(({ note }) => note)).size >= 3);
    assert.ok(bookings.every(({ title }) => !/^(予約|会議)\s*\d+$/.test(title)));
  });

  for (const instant of [
    "2026-11-30T15:04:00.000Z",
    "2026-12-01T03:20:00.000Z",
    "2026-12-01T14:58:00.000Z",
  ]) {
    test(`seed active rows comply with booking constraints: ${instant}`, () => {
      const { rooms, bookings } = createSeed(new Date(instant));
      for (const row of bookings.filter(({ status }) => status === "active")) {
        assert.equal(validateBooking(row, rooms, bookings, row.id), null, row.title);
      }
    });
  }
};
