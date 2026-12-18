import assert from "node:assert/strict";
import test from "node:test";
import { recentDateRange, toUtcDayRange, toUtcInstant, todayUtcMinus6, validateDateRange } from "./dateRange.js";

test("converts UTC-6 local dates and times to UTC independently of browser timezone", () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ["Pacific/Kiritimati", "America/Los_Angeles"]) {
      process.env.TZ = zone;
      assert.equal(toUtcInstant("2026-12-16"), "2026-12-16T06:00:00.000Z");
      assert.equal(toUtcInstant("2026-12-31T23:59:59.125"), "2027-01-01T05:59:59.125Z");
      assert.equal(toUtcInstant("2021-07-10T12:15"), "2021-07-10T18:15:00.000Z");
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("converts full inclusive local days to a half-open UTC range", () => {
  assert.deepEqual(toUtcDayRange({ startDate: "2026-12-16", endDate: "2026-12-16" }), {
    startDate: "2026-12-16T06:00:00.000Z",
    endDate: "2026-12-17T06:00:00.000Z",
  });
  assert.deepEqual(toUtcDayRange({ endDate: "2024-02-29" }), {
    endDate: "2024-03-01T06:00:00.000Z",
  });
  assert.deepEqual(toUtcDayRange({}), {});
});

test("rejects invalid local dates, times and already-zoned inputs", () => {
  for (const value of ["2026-02-30", "0000-01-01", "2026-01-01T24:00", "2026-01-01T10:60", "2026-01-01T10:00:00Z", "2026-01-01T10:00-06:00"]) {
    assert.throws(() => toUtcInstant(value), /fecha/);
  }
  assert.throws(() => toUtcDayRange({ endDate: "9999-12-31" }), /rango/);
  assert.throws(() => toUtcDayRange({ startDate: "2026-12-17", endDate: "2026-12-16" }), /posterior/);
  assert.throws(() => toUtcDayRange({ endDate: "2026-12-16T12:00" }), /fecha/);
});

test("limits the start date to the current fixed UTC-6 calendar day", () => {
  const now = new Date("2026-12-17T02:00:00Z");
  assert.equal(todayUtcMinus6(now), "2026-12-16");
  assert.equal(validateDateRange({ startDate: "2026-12-16" }, now), "");
  assert.match(validateDateRange({ startDate: "2026-12-17" }, now), /día actual/);
});

test("builds inclusive recent UTC-6 calendar ranges across month and year boundaries", () => {
  const now = new Date("2024-03-01T04:00:00Z");
  assert.deepEqual(recentDateRange(1, now), { startDate: "2024-02-29", endDate: "2024-02-29" });
  assert.deepEqual(recentDateRange(7, now), { startDate: "2024-02-23", endDate: "2024-02-29" });
  assert.deepEqual(recentDateRange(30, now), { startDate: "2024-01-31", endDate: "2024-02-29" });
  assert.deepEqual(recentDateRange(7, new Date("2026-01-02T18:00:00Z")), {
    startDate: "2025-12-27", endDate: "2026-01-02",
  });
  assert.deepEqual(toUtcDayRange(recentDateRange(7, now)), {
    startDate: "2024-02-23T06:00:00.000Z",
    endDate: "2024-03-01T06:00:00.000Z",
  });
  for (const days of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => recentDateRange(days, now));
  }
});
