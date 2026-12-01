module.exports = async ({ assert, test, fixtures }) => {
  const { NOW, board, booking, room } = fixtures;
  const { isBoardData, parseBackup, serializeBackup } = await import("../src/lib/backup.ts");
  const { bookingCsvFilename, createBookingsCsv, escapeCsvCell } =
    await import("../src/lib/csv.ts");

  const invalidCases = [
    ["null root", null],
    ["root array", []],
    ["unknown version", board({ version: 2 })],
    ["missing updatedAt", board({ updatedAt: undefined })],
    ["ambiguous date-only timestamp", board({ updatedAt: "2026-12-01" })],
    ["timestamp with invalid date", board({ updatedAt: "2026-02-30T02:00:00.000Z" })],
    ["missing rooms", board({ rooms: undefined })],
    ["missing bookings", board({ bookings: undefined })],
    ["null room", board({ rooms: [null] })],
    ["blank room ID", board({ rooms: [room({ id: " " })] })],
    ["invalid room kind", board({ rooms: [room({ kind: "phone" })] })],
    ["fractional room capacity", board({ rooms: [room({ capacity: 1.25 })] })],
    ["nontext equipment", board({ rooms: [room({ equipment: [1] })] })],
    ["invalid room hours", board({ rooms: [room({ opensAt: "18:00" })] })],
    ["duplicate room IDs", board({ rooms: [room(), room({ name: "別の会議室" })] })],
    ["duplicate booking IDs", board({ bookings: [booking(), booking({ date: "2026-12-03" })] })],
    ["booking with unknown status", board({ bookings: [booking({ status: "draft" })] })],
    ["booking with invalid date", board({ bookings: [booking({ date: "2026-04-31" })] })],
    ["booking with invalid time", board({ bookings: [booking({ start: "9:00" })] })],
    ["same-time booking", board({ bookings: [booking({ end: "10:00" })] })],
    ["overnight booking", board({ bookings: [booking({ start: "23:30", end: "00:10" })] })],
    ["negative attendees", board({ bookings: [booking({ attendees: -5 })] })],
    ["missing note", board({ bookings: [booking({ note: undefined })] })],
    ["blank title", board({ bookings: [booking({ title: "　" })] })],
    ["blank booker", board({ bookings: [booking({ booker: "" })] })],
    ["blank room reference", board({ bookings: [booking({ roomId: "" })] })],
  ];

  for (const [name, value] of invalidCases) {
    test(`backup rejects ${name}`, () => {
      assert.equal(isBoardData(value), false);
      assert.equal(parseBackup(JSON.stringify(value), NOW).ok, false);
    });
  }

  for (const malformed of ["", " ", "{", "JSON 非対応", "undefined"]) {
    test(`backup rejects malformed JSON: ${JSON.stringify(malformed)}`, () => {
      const result = parseBackup(malformed, NOW);
      assert.equal(result.ok, false);
      assert.match(result.message, /JSON/);
    });
  }

  test("backup rejects a timestamp after the current clock", () => {
    const input = board({ updatedAt: "2026-12-01T02:00:00.001Z" });
    const result = parseBackup(serializeBackup(input), NOW);
    assert.equal(result.ok, false);
    assert.match(result.message, /日時/);
  });

  test("backup round-trips all fields and accepts a UTF-8 BOM", () => {
    const value = board({
      bookings: [booking({ status: "cancelled", note: "要確認、改行\nあり" })],
      rooms: [room({ equipment: ["マイク", "白板"] })],
    });
    const text = serializeBackup(value);
    assert.equal(text.endsWith("\n"), true);
    assert.deepEqual(parseBackup(text, NOW), { ok: true, data: value });
    assert.deepEqual(parseBackup("\uFEFF" + text, NOW), { ok: true, data: value });
  });

  test("backup preserves historical rows that refer to deleted rooms", () => {
    const input = board({ rooms: [], bookings: [booking({ date: "2026-11-01" })] });
    assert.deepEqual(parseBackup(serializeBackup(input), NOW), { ok: true, data: input });
  });

  test("backup preserves overlapping rows so the board can surface existing conflicts", () => {
    const input = board({ bookings: [booking(), booking({ id: "double-booked" })] });
    assert.deepEqual(parseBackup(serializeBackup(input), NOW), { ok: true, data: input });
  });

  test("backup can represent a board with no rooms or bookings", () => {
    const input = board({ rooms: [], bookings: [] });
    assert.deepEqual(parseBackup(serializeBackup(input), NOW), { ok: true, data: input });
  });

  for (const text of [
    "=SUM(1,2)",
    "+1",
    "-2",
    "@SUM(A1)",
    "  =1",
    "\ttext",
    "\rtext",
    "\ntext",
    "＝1",
    "＋1",
    "－1",
    "＠1",
  ]) {
    test(`CSV escapes potentially active prefixes: ${JSON.stringify(text)}`, () => {
      assert.equal(escapeCsvCell(text), `"'${text}"`);
    });
  }

  test("CSV doubles quotes and retains embedded commas and CRLF", () => {
    assert.equal(escapeCsvCell('確認 "済み",\r\n詳細'), '"確認 ""済み"",\r\n詳細"');
  });

  test("CSV uses a BOM, explicit status and CRLF across rows", () => {
    const csv = createBookingsCsv(
      [
        booking({ title: "=1+1", note: "棚を確認" }),
        booking({ status: "cancelled", roomId: "deleted" }),
      ],
      [room()],
    );
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.ok(csv.startsWith('\uFEFF"日付","部屋・ブース"'));
    assert.equal(csv.split("\r\n").length, 4);
    assert.ok(csv.includes('"会議室 A"'));
    assert.ok(csv.includes('"削除済みの部屋"'));
    assert.ok(csv.includes('"取消済み"'));
    assert.ok(csv.includes('"予約済み"'));
    assert.ok(csv.includes(`"'=1+1"`));
  });

  test("CSV applies safety escaping to room names, bookers, and notes too", () => {
    const csv = createBookingsCsv(
      [booking({ booker: "+役割", note: "＠詳報" })],
      [room({ name: "-会議室" })],
    );
    for (const value of ["-会議室", "+役割", "＠詳報"]) {
      assert.ok(csv.includes(`"'${value}"`));
    }
  });

  test("CSV filenames use the current day in JST at a UTC year boundary", () => {
    assert.equal(
      bookingCsvFilename(new Date("2026-12-31T15:00:00.000Z")),
      "meeting-room-bookings-2027-01-01.csv",
    );
  });
};
