const CACHE_NAME = "meeting-room-booking-shell-v1";
const DAY_SHELL = "/bookings/2000-01-01";
const PAGES = ["/", "/bookings", DAY_SHELL, "/rooms", "/backup", "/about"];
const FILES = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
const DAY_PATH = /^\/bookings\/\d{4}-\d{2}-\d{2}$/;

async function checkedFetch(path) {
  const response = await fetch(path, { cache: "reload" });
  if (!response.ok) throw new Error(`Offline asset unavailable: ${path}`);
  return response;
}

function pageAssets(html) {
  const urls = new Set();
  for (const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const attribute = /\b(?:src|href)=["']([^"']+)["']/i.exec(tag[0]);
    if (!attribute) continue;
    const url = new URL(attribute[1].replaceAll("&amp;", "&"), self.location.origin);
    if (url.origin !== self.location.origin) continue;
    if (url.pathname.startsWith("/_next/static/") || url.pathname === "/icon.svg") {
      urls.add(url.pathname + url.search);
    }
  }
  return urls;
}

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  const pages = await Promise.all(
    PAGES.map(async (path) => {
      const response = await checkedFetch(path);
      const assets = pageAssets(await response.clone().text());
      await cache.put(path, response);
      return assets;
    }),
  );
  const files = new Set([...FILES, ...pages.flatMap((assets) => [...assets])]);
  await Promise.all([...files].map(async (path) => cache.put(path, await checkedFetch(path))));
}

self.addEventListener("install", (event) => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("meeting-room-booking-shell-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function navigate(request, shell) {
  try {
    return await fetch(request);
  } catch {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(shell)) ?? Response.error();
  }
}

async function staticAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = url.pathname.replace(/\/$/, "") || "/";

  if (request.mode === "navigate") {
    const shell = DAY_PATH.test(path) ? DAY_SHELL : path;
    if (PAGES.includes(shell)) event.respondWith(navigate(request, shell));
  } else if (path.startsWith("/_next/static/") || path === "/icon.svg" || FILES.includes(path)) {
    event.respondWith(staticAsset(request));
  }
});
