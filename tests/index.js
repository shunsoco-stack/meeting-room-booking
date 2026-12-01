async function load(path) {
  return (await import(path)).default;
}

async function run() {
  const { default: assert } = await import("node:assert/strict");
  const { test } = await import("node:test");
  const suites = await Promise.all([
    load("./dates.test.js"),
    load("./bookings.test.js"),
    load("./seed.test.js"),
    load("./storage.test.js"),
    load("./backup-csv.test.js"),
    load("./service-worker.test.js"),
  ]);

  const fixtures = await load("./fixtures.js");
  for (const suite of suites) await suite({ assert, test, fixtures });
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
