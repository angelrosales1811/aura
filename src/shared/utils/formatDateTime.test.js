import assert from "node:assert/strict";
import test from "node:test";
import { formatDateTime } from "./formatDateTime.js";

test("formats UTC timestamps in Mexico City with the required 24-hour format", () => {
  assert.equal(
    formatDateTime("2026-12-10T15:30:00Z"),
    "10/12/2026 - 09:30:00 UTC-6 CDMX",
  );
});

test("uses the historical Mexico City offset for the represented instant", () => {
  assert.equal(
    formatDateTime("2021-07-10T15:30:00Z"),
    "10/07/2021 - 10:30:00 UTC-5 CDMX",
  );
});

test("does not depend on the browser time zone", () => {
  const previousTimeZone = process.env.TZ;
  try {
    process.env.TZ = "Pacific/Honolulu";
    assert.equal(
      formatDateTime("2026-12-10T15:30:00Z"),
      "10/12/2026 - 09:30:00 UTC-6 CDMX",
    );
  } finally {
    if (previousTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimeZone;
  }
});

test("returns a dash for null, invalid, impossible, and zone-less timestamps", () => {
  assert.equal(formatDateTime(null), "—");
  assert.equal(formatDateTime("not a date"), "—");
  assert.equal(formatDateTime("2026-02-31T15:30:00Z"), "—");
  assert.equal(formatDateTime("2026-12-10T15:30:00"), "—");
  assert.equal(formatDateTime("2026-12-10"), "—");
});

test("accepts explicit ISO offsets and Date instances", () => {
  assert.equal(
    formatDateTime("2026-12-10T17:30:00+02:00"),
    "10/12/2026 - 09:30:00 UTC-6 CDMX",
  );
  assert.equal(
    formatDateTime(new Date("2026-12-10T15:30:00Z")),
    "10/12/2026 - 09:30:00 UTC-6 CDMX",
  );
});
