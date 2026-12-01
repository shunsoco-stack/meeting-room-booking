module.exports = async ({ assert, test, fixtures }) => {
  const { NOW, board, booking, room, memoryStorage } = fixtures;
  const { commitBoard, initializeBoard, readSnapshot, STORAGE_KEY, RECOVERY_KEY_PREFIX } =
    await import("../src/lib/storage.ts");
  const saved = JSON.stringify(board());

  function fixtureStorage(data = board()) {
    return memoryStorage({ [STORAGE_KEY]: JSON.stringify(data) });
  }

  function saveBooking(expected, overrides = {}, id = expected?.id ?? "new") {
    return {
      type: "save-booking",
      id,
      expected,
      draft: { ...(expected ?? booking()), ...overrides },
    };
  }

  function saveRoom(expected, overrides = {}, id = expected?.id ?? "new-room") {
    return {
      type: "save-room",
      id,
      expected,
      draft: { ...(expected ?? room()), ...overrides },
    };
  }

  test("missing is distinct from corrupt and first visit writes exactly one seed", () => {
    const store = memoryStorage();
    assert.deepEqual(readSnapshot(store), { status: "missing", raw: null });
    const initial = initializeBoard(store, NOW);
    assert.equal(initial.status, "ready");
    assert.equal(store.writes.length, 1);
    assert.deepEqual(initializeBoard(store, NOW), initial);
    assert.equal(store.writes.length, 1);
  });

  for (const original of ["", "null", "   ", "{", "[]", '{"version":2}']) {
    test(`startup preserves malformed localStorage: ${JSON.stringify(original)}`, () => {
      const store = memoryStorage({ [STORAGE_KEY]: original });
      const initial = initializeBoard(store, NOW);
      assert.equal(initial.status, "corrupt");
      assert.equal(initial.raw, original);
      assert.equal(store.getItem(STORAGE_KEY), original);
      assert.equal(store.writes.length, 0);
    });
  }

  test("a rollback leaves future-marked valid saved data readable and unchanged", () => {
    const store = fixtureStorage();
    const earlier = new Date("2026-11-30T02:00:00.000Z");
    const snapshot = initializeBoard(store, earlier);
    assert.equal(snapshot.status, "ready");
    assert.equal(snapshot.raw, saved);
    assert.deepEqual(snapshot.data, board());
    assert.equal(store.writes.length, 0);
  });

  test("a legitimate edit after clock rollback keeps the persisted timestamp", () => {
    const store = fixtureStorage();
    const result = commitBoard(store, saveBooking(booking(), { title: "新しい件名" }), new Date(0));
    assert.equal(result.ok, true);
    assert.equal(result.snapshot.data.updatedAt, NOW.toISOString());
    assert.equal(readSnapshot(store).data.bookings[0].title, "新しい件名");
  });

  test("inaccessible localStorage returns a message and never writes", () => {
    const store = memoryStorage({}, { failRead: true });
    const initial = initializeBoard(store, NOW);
    assert.equal(initial.status, "unavailable");
    assert.equal(typeof initial.message, "string");
    assert.equal(commitBoard(store, saveBooking(booking()), NOW).ok, false);
    assert.equal(store.writes.length, 0);
  });

  test("first-run quota failure reports unavailable without inventing a saved copy", () => {
    const store = memoryStorage({}, { failWrite: () => true });
    assert.equal(initializeBoard(store, NOW).status, "unavailable");
    assert.equal(store.getItem(STORAGE_KEY), null);
  });

  test("quota failure during an edit preserves the previous serialized board", () => {
    const store = memoryStorage({ [STORAGE_KEY]: saved }, { failWrite: () => true });
    const result = commitBoard(store, saveBooking(booking(), { title: "変更" }), NOW);
    assert.equal(result.ok, false);
    assert.equal(result.snapshot.raw, saved);
    assert.equal(store.getItem(STORAGE_KEY), saved);
  });

  test("same reservation from a stale tab cannot supersede another editor", () => {
    const store = fixtureStorage();
    const opening = readSnapshot(store).data.bookings[0];
    const first = commitBoard(store, saveBooking(opening, { title: "先に保存した予約" }), NOW);
    assert.equal(first.ok, true);
    const second = commitBoard(store, saveBooking(opening, { title: "古いタブの変更" }), NOW);
    assert.equal(second.ok, false);
    assert.match(second.message, /変更/);
    assert.equal(readSnapshot(store).data.bookings[0].title, "先に保存した予約");
    assert.equal(store.writes.length, 1);
  });

  test("same room from a stale tab cannot supersede another editor", () => {
    const store = fixtureStorage();
    const opening = readSnapshot(store).data.rooms[0];
    const first = commitBoard(store, saveRoom(opening, { equipment: ["プロジェクター"] }), NOW);
    assert.equal(first.ok, true);
    const second = commitBoard(store, saveRoom(opening, { capacity: 9 }), NOW);
    assert.equal(second.ok, false);
    assert.match(second.message, /変更/);
    assert.deepEqual(readSnapshot(store).data.rooms[0].equipment, ["プロジェクター"]);
    assert.equal(store.writes.length, 1);
  });

  test("a stale cancellation cannot silently cancel an edited reservation", () => {
    const store = fixtureStorage();
    assert.equal(
      commitBoard(store, saveBooking(booking(), { title: "修正した件名" }), NOW).ok,
      true,
    );
    const result = commitBoard(store, { type: "cancel-booking", expected: booking() }, NOW);
    assert.equal(result.ok, false);
    assert.equal(readSnapshot(store).data.bookings[0].status, "active");
  });

  test("a stale reservation form cannot reactivate a cancellation", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, { type: "cancel-booking", expected: booking() }, NOW).ok, true);
    assert.equal(commitBoard(store, saveBooking(booking(), { title: "変更案" }), NOW).ok, false);
    assert.equal(readSnapshot(store).data.bookings[0].status, "cancelled");
  });

  test("a duplicate cancellation is refused", () => {
    const store = fixtureStorage();
    const cancel = { type: "cancel-booking", expected: booking() };
    assert.equal(commitBoard(store, cancel, NOW).ok, true);
    assert.equal(commitBoard(store, cancel, NOW).ok, false);
    assert.equal(store.writes.length, 1);
  });

  test("stale room removal fails after editing that room", () => {
    const store = fixtureStorage();
    assert.equal(
      commitBoard(store, saveRoom(room(), { equipment: ["新しいモニタ"] }), NOW).ok,
      true,
    );
    assert.equal(commitBoard(store, { type: "delete-room", expected: room() }, NOW).ok, false);
    assert.equal(readSnapshot(store).data.rooms.length, 1);
  });

  test("saving a reservation after its room was deleted fails validation", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, { type: "delete-room", expected: room() }, NOW).ok, true);
    const result = commitBoard(store, saveBooking(booking(), { title: "変更" }), NOW);
    assert.equal(result.ok, false);
    assert.equal(readSnapshot(store).data.bookings.length, 1);
  });

  test("room edits and reservation edits from distinct tabs both persist", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, saveRoom(room(), { equipment: ["スピーカー"] }), NOW).ok, true);
    assert.equal(
      commitBoard(store, saveBooking(booking(), { title: "変更した件名" }), NOW).ok,
      true,
    );
    const snapshot = readSnapshot(store);
    assert.deepEqual(snapshot.data.rooms[0].equipment, ["スピーカー"]);
    assert.equal(snapshot.data.bookings[0].title, "変更した件名");
  });

  test("a new conflicting row added in another tab is considered at save time", () => {
    const store = fixtureStorage();
    const first = saveBooking(null, { start: "12:00", end: "13:00" }, "first");
    const second = saveBooking(null, { start: "12:30", end: "13:30" }, "second");
    assert.equal(commitBoard(store, first, NOW).ok, true);
    assert.equal(commitBoard(store, second, NOW).ok, false);
    assert.equal(store.writes.length, 1);
  });

  test("a booking added after a room form opens protects its capacity", () => {
    const store = fixtureStorage();
    const freshBooking = saveBooking(null, { start: "12:00", end: "13:00" });
    assert.equal(commitBoard(store, freshBooking, NOW).ok, true);
    assert.equal(commitBoard(store, saveRoom(room(), { capacity: 2 }), NOW).ok, false);
    assert.equal(readSnapshot(store).data.rooms[0].capacity, 6);
  });

  test("the most recent room capacity is considered at reservation save time", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, saveRoom(room(), { capacity: 2 }), NOW).ok, true);
    assert.equal(
      commitBoard(store, saveBooking(null, { start: "12:00", end: "13:00" }), NOW).ok,
      false,
    );
    assert.equal(readSnapshot(store).data.bookings.length, 1);
  });

  test("an upcoming booking added since confirmation blocks room removal", () => {
    const store = fixtureStorage();
    assert.equal(
      commitBoard(store, saveBooking(null, { start: "11:30", end: "12:00" }), NOW).ok,
      true,
    );
    assert.equal(commitBoard(store, { type: "delete-room", expected: room() }, NOW).ok, false);
    assert.equal(store.writes.length, 1);
  });

  test("room removal keeps past reservation data readable", () => {
    const store = fixtureStorage();
    const result = commitBoard(store, { type: "delete-room", expected: room() }, NOW);
    assert.equal(result.ok, true);
    assert.deepEqual(readSnapshot(store).data.rooms, []);
    assert.deepEqual(readSnapshot(store).data.bookings, [booking()]);
  });

  test("cancellation immediately reopens the same time for another booking", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, { type: "cancel-booking", expected: booking() }, NOW).ok, true);
    assert.equal(commitBoard(store, saveBooking(null), NOW).ok, true);
    assert.deepEqual(
      readSnapshot(store).data.bookings.map(({ status }) => status),
      ["cancelled", "active"],
    );
  });

  test("new records cannot reuse an existing ID", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, saveBooking(null, {}, booking().id), NOW).ok, false);
    assert.equal(commitBoard(store, saveRoom(null, {}, room().id), NOW).ok, false);
    assert.equal(store.writes.length, 0);
  });

  test("ordinary commits do not seed over missing or malformed data", () => {
    for (const entries of [{}, { [STORAGE_KEY]: "" }]) {
      const store = memoryStorage(entries);
      assert.equal(commitBoard(store, saveBooking(null), NOW).ok, false);
      assert.equal(store.writes.length, 0);
    }
  });

  test("whole-board replacement refuses a stale confirmation after a valid edit", () => {
    const store = fixtureStorage();
    assert.equal(commitBoard(store, saveBooking(booking(), { title: "保存済み" }), NOW).ok, true);
    const result = commitBoard(store, { type: "replace", expectedRaw: saved, data: board() }, NOW);
    assert.equal(result.ok, false);
    assert.equal(readSnapshot(store).data.bookings[0].title, "保存済み");
    assert.equal(store.writes.length, 1);
  });

  test("whole-board replacement refuses invalid import without touching the original", () => {
    const store = fixtureStorage();
    const result = commitBoard(
      store,
      { type: "replace", expectedRaw: saved, data: { version: 2 } },
      NOW,
    );
    assert.equal(result.ok, false);
    assert.equal(store.getItem(STORAGE_KEY), saved);
    assert.equal(store.writes.length, 0);
  });

  test("whole-board replacement distinguishes null from a corrupt empty value", () => {
    const store = memoryStorage({ [STORAGE_KEY]: "" });
    const result = commitBoard(store, { type: "replace", expectedRaw: null, data: board() }, NOW);
    assert.equal(result.ok, false);
    assert.equal(store.writes.length, 0);
  });

  for (const raw of ["", "{元の壊れたデータ"]) {
    test(`explicit recovery preserves the corrupt original first: ${JSON.stringify(raw)}`, () => {
      const store = memoryStorage({ [STORAGE_KEY]: raw });
      const result = commitBoard(store, { type: "replace", expectedRaw: raw, data: board() }, NOW);
      assert.equal(result.ok, true);
      assert.deepEqual(
        store.writes.map(([key]) => key),
        [RECOVERY_KEY_PREFIX + "1", STORAGE_KEY],
      );
      assert.equal(store.getItem(RECOVERY_KEY_PREFIX + "1"), raw);
      assert.equal(store.getItem(STORAGE_KEY), saved);
    });
  }

  test("recovery never overwrites a different previous corrupt archive", () => {
    const firstRecovery = RECOVERY_KEY_PREFIX + "1";
    const store = memoryStorage({ [STORAGE_KEY]: "", [firstRecovery]: "{以前" });
    const result = commitBoard(store, { type: "replace", expectedRaw: "", data: board() }, NOW);
    assert.equal(result.ok, true);
    assert.equal(store.getItem(firstRecovery), "{以前");
    assert.equal(store.getItem(RECOVERY_KEY_PREFIX + "2"), "");
  });

  test("recovery failure leaves the only original copy untouched", () => {
    const settings = { failWrite: (key) => key.startsWith(RECOVERY_KEY_PREFIX) };
    const store = memoryStorage({ [STORAGE_KEY]: "{壊れた原本" }, settings);
    const result = commitBoard(
      store,
      { type: "replace", expectedRaw: "{壊れた原本", data: board() },
      NOW,
    );
    assert.equal(result.ok, false);
    assert.equal(store.getItem(STORAGE_KEY), "{壊れた原本");
    assert.equal(store.writes.length, 0);
  });
};
