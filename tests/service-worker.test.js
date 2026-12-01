const origin = "https://app.example.test";
const dailyShell = "/bookings/2000-01-01";
const pages = new Map([
  ["/", "home"],
  ["/bookings", "bookings"],
  [dailyShell, "daily"],
  ["/rooms", "rooms"],
  ["/backup", "backup"],
  ["/about", "about"],
]);

function setupWorker(code) {
  const cachesByName = new Map();
  const handlers = new Map();
  const requests = [];
  const network = new Map();
  let offline = false;
  let waitingSkipped = false;
  let controlClaimed = false;

  function getUrl(value) {
    return new URL(typeof value === "string" ? value : value.url, origin);
  }

  function makeCache() {
    const responses = new Map();
    return {
      async put(request, response) {
        responses.set(getUrl(request).href, response.clone());
      },
      async match(request) {
        return responses.get(getUrl(request).href)?.clone();
      },
    };
  }

  const context = {
    URL,
    Response,
    self: {
      location: new URL(origin),
      addEventListener(type, handler) {
        handlers.set(type, handler);
      },
      async skipWaiting() {
        waitingSkipped = true;
      },
      clients: {
        async claim() {
          controlClaimed = true;
        },
      },
    },
    caches: {
      async open(name) {
        if (!cachesByName.has(name)) cachesByName.set(name, makeCache());
        return cachesByName.get(name);
      },
      async keys() {
        return [...cachesByName.keys()];
      },
      async delete(name) {
        return cachesByName.delete(name);
      },
    },
    async fetch(request) {
      const url = getUrl(request);
      const path = url.pathname + url.search;
      requests.push({ origin: url.origin, path });
      if (offline) throw new TypeError("Offline");
      return network.has(path)
        ? new Response(network.get(path))
        : new Response("Not found", { status: 404 });
    },
  };

  for (const [path, name] of pages) {
    const js = `/_next/static/chunks/${name}.js`;
    const css = `/_next/static/chunks/${name}.css?v=1&locale=ja`;
    const markup = [
      `<link rel="stylesheet" href="${css.replace("&", "&amp;")}">`,
      `<script defer src='${js}'></script>`,
      '<link rel="preload" as="script" href="/_next/static/chunks/shared.js">',
      '<script src="https://outside.example.test/_next/static/chunks/ignored.js"></script>',
      '<link rel="icon" href="/icon.svg">',
      `<main>${name} shell</main>`,
    ];
    network.set(path, markup.join(""));
    network.set(js, `${name} script`);
    network.set(css, `${name} stylesheet`);
  }
  network.set("/_next/static/chunks/shared.js", "shared script");
  network.set("/manifest.webmanifest", "{}");
  network.set("/icon.svg", "<svg></svg>");
  network.set("/icon-192.png", "192 icon");
  network.set("/icon-512.png", "512 icon");

  function runLifecycle(type) {
    let completion;
    handlers.get(type)({
      waitUntil(task) {
        completion = task;
      },
    });
    return completion;
  }

  function fetchEvent(path, overrides = {}) {
    let response;
    handlers.get("fetch")({
      request: { url: getUrl(path).href, method: "GET", mode: "navigate", ...overrides },
      respondWith(promise) {
        response = promise;
      },
    });
    return response;
  }

  code.runInNewContext(context);
  return {
    requests,
    network,
    caches: context.caches,
    install: () => runLifecycle("install"),
    activate: () => runLifecycle("activate"),
    fetchEvent,
    setOffline() {
      offline = true;
    },
    isWaitingSkipped: () => waitingSkipped,
    isControlClaimed: () => controlClaimed,
  };
}

module.exports = async ({ assert, test }) => {
  const { readFile } = await import("node:fs/promises");
  const { Script } = await import("node:vm");
  const { join } = await import("node:path");
  const source = await readFile(join(__dirname, "../public/sw.js"), "utf8");
  const code = new Script(source, { filename: "sw.js" });

  test("SW installation caches each screen and assets unique to that screen", async () => {
    const runtime = setupWorker(code);
    await runtime.install();
    const paths = runtime.requests.map(({ path }) => path);
    for (const [page, name] of pages) {
      assert.ok(paths.includes(page), page);
      assert.ok(paths.includes(`/_next/static/chunks/${name}.js`), name);
      assert.ok(paths.includes(`/_next/static/chunks/${name}.css?v=1&locale=ja`), name);
    }
    assert.equal(paths.filter((path) => path === "/_next/static/chunks/shared.js").length, 1);
    assert.equal(
      runtime.requests.every((request) => request.origin === origin),
      true,
    );
    for (const path of ["/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"]) {
      assert.ok(paths.includes(path), path);
    }
    assert.equal(runtime.isWaitingSkipped(), true);
  });

  test("SW installation refuses activation if a required screen chunk is missing", async () => {
    const runtime = setupWorker(code);
    runtime.network.delete("/_next/static/chunks/rooms.js");
    await assert.rejects(runtime.install(), /rooms\.js/);
    assert.equal(runtime.isWaitingSkipped(), false);
  });

  for (const [page, name] of pages) {
    test(`SW offline navigation returns the installed shell: ${name}`, async () => {
      const runtime = setupWorker(code);
      await runtime.install();
      runtime.setOffline();
      const response = await runtime.fetchEvent(page);
      assert.ok((await response.text()).includes(`<main>${name} shell</main>`));
    });
  }

  test("SW serves the daily shell for an unvisited date, also with a query and slash", async () => {
    const runtime = setupWorker(code);
    await runtime.install();
    runtime.setOffline();
    const response = await runtime.fetchEvent("/bookings/2040-02-29/?source=today");
    assert.ok((await response.text()).includes("<main>daily shell</main>"));
    assert.ok(runtime.requests.some(({ path }) => path === "/bookings/2040-02-29/?source=today"));
  });

  test("SW online navigation uses the requested date response first", async () => {
    const runtime = setupWorker(code);
    await runtime.install();
    runtime.network.set("/bookings/2040-02-29", "requested online date");
    const response = await runtime.fetchEvent("/bookings/2040-02-29");
    assert.equal(await response.text(), "requested online date");
  });

  test("SW answers associated scripts and styles offline without another network request", async () => {
    const runtime = setupWorker(code);
    await runtime.install();
    runtime.setOffline();
    const requestCount = runtime.requests.length;
    const script = await runtime.fetchEvent("/_next/static/chunks/rooms.js", { mode: "cors" });
    const css = await runtime.fetchEvent("/_next/static/chunks/daily.css?v=1&locale=ja", {
      mode: "cors",
    });
    assert.equal(await script.text(), "rooms script");
    assert.equal(await css.text(), "daily stylesheet");
    assert.equal(runtime.requests.length, requestCount);
  });

  test("SW ignores third-party, unrelated and non-GET navigations", () => {
    const runtime = setupWorker(code);
    assert.equal(runtime.fetchEvent("https://outside.example.test/rooms"), undefined);
    assert.equal(runtime.fetchEvent("/unrelated"), undefined);
    assert.equal(runtime.fetchEvent("/rooms", { method: "POST" }), undefined);
  });

  test("SW activation drops outdated app caches and leaves other caches alone", async () => {
    const runtime = setupWorker(code);
    await runtime.caches.open("meeting-room-booking-shell-older");
    await runtime.caches.open("unrelated");
    await runtime.install();
    await runtime.activate();
    const names = await runtime.caches.keys();
    assert.ok(names.includes("unrelated"));
    assert.equal(names.includes("meeting-room-booking-shell-older"), false);
    assert.equal(runtime.isControlClaimed(), true);
  });
};
