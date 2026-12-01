module.exports = async ({ assert, test }) => {
  const { addDays, fromMinutes, getJstNow, isValidDate, isValidTime, toMinutes } =
    await import("../src/lib/dates.ts");

  const dateCases = [
    ["2026-12-01", true],
    ["2024-02-29", true],
    ["2000-02-29", true],
    ["2100-02-29", false],
    ["2026-02-29", false],
    ["2026-04-31", false],
    ["2026-00-01", false],
    ["2026-13-01", false],
    ["2026-12-00", false],
    ["2026-12-32", false],
    ["2026-2-01", false],
    ["2026-12-1", false],
    ["2026/12/01", false],
    [" 2026-12-01", false],
    ["2026-12-01T00:00:00", false],
    ["", false],
  ];
  for (const [value, valid] of dateCases) {
    test(`date validation: ${JSON.stringify(value)} is ${valid ? "valid" : "invalid"}`, () => {
      assert.equal(isValidDate(value), valid);
    });
  }

  const timeCases = [
    ["00:00", true],
    ["09:35", true],
    ["23:59", true],
    ["24:00", false],
    ["12:60", false],
    ["09:00:00", false],
    ["9:00", false],
    ["12:5", false],
    ["00：00", false],
    ["23:59 ", false],
    ["", false],
  ];
  for (const [value, valid] of timeCases) {
    test(`time validation: ${JSON.stringify(value)} is ${valid ? "valid" : "invalid"}`, () => {
      assert.equal(isValidTime(value), valid);
    });
  }

  for (const [utc, date, time] of [
    ["2026-11-30T14:59:00.000Z", "2026-11-30", "23:59"],
    ["2026-11-30T15:00:00.000Z", "2026-12-01", "00:00"],
    ["2026-12-31T15:27:00.000Z", "2027-01-01", "00:27"],
    ["2024-02-28T15:10:00.000Z", "2024-02-29", "00:10"],
    ["2026-02-28T15:30:00.000Z", "2026-03-01", "00:30"],
  ]) {
    test(`JST rollover: ${utc}`, () => {
      assert.deepEqual(getJstNow(new Date(utc)), { date, time });
    });
  }

  for (const [date, offset, expected] of [
    ["2026-11-30", 1, "2026-12-01"],
    ["2026-12-31", 1, "2027-01-01"],
    ["2027-01-01", -1, "2026-12-31"],
    ["2024-02-28", 2, "2024-03-01"],
    ["2024-03-01", -1, "2024-02-29"],
    ["2026-03-01", -1, "2026-02-28"],
    ["2026-12-01", 0, "2026-12-01"],
  ]) {
    test(`date arithmetic: ${date} offset ${offset}`, () => {
      assert.equal(addDays(date, offset), expected);
    });
  }

  for (const [time, minutes] of [
    ["00:00", 0],
    ["09:35", 575],
    ["23:59", 1439],
  ]) {
    test(`minute conversion round-trip: ${time}`, () => {
      assert.equal(toMinutes(time), minutes);
      assert.equal(fromMinutes(minutes), time);
    });
  }
};
