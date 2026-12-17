import assert from "node:assert/strict";
import test from "node:test";
import {
  collectPaginatedRecords,
  PaginationCollectionError,
} from "./collectPaginatedRecords.js";
import { filterOptionsByApplication } from "./filterOptionsByApplication.js";
import { uniqueStringValues } from "./uniqueStringValues.js";

test("collects every page before building the selected application's action catalog", async () => {
  const source = [
    { id: 1, applicationId: "a", action: "UPDATE" },
    { id: 2, applicationId: "b", action: "DELETE" },
    { id: 3, applicationId: "a", action: "CREATE" },
    { id: 4, applicationId: "a", action: "UPDATE" },
    { id: 5, applicationId: null, action: "OTHER" },
  ];
  const progress = [];
  const result = await collectPaginatedRecords({
    limit: 2,
    loadPage: async ({ page, limit }) => ({
      page,
      limit,
      total: source.length,
      items: source.slice((page - 1) * limit, page * limit),
    }),
    getId: (record) => record.id,
    onProgress: (value) => progress.push(value.loaded),
  });
  assert.equal(result.incomplete, false);
  const application = filterOptionsByApplication(result.records, "a");
  assert.deepEqual(progress, [2, 4, 5]);
  assert.deepEqual(
    uniqueStringValues(application, (event) => event.action),
    ["CREATE", "UPDATE"],
  );
  assert.deepEqual(
    application
      .filter((event) => event.action === "UPDATE")
      .map((event) => event.id),
    [1, 4],
  );
});

test("keeps records and indicates an incomplete result if totals change between pages", async () => {
  const source = Array.from({ length: 116 }, (_, index) => ({
    id: String(index + 1),
    applicationId: "a",
    action: index === 115 ? "CREATE" : "UPDATE",
  }));
  const result = await collectPaginatedRecords({
    limit: 100,
    getId: (record) => record.id,
    loadPage: async ({ page, limit }) => ({
      page,
      limit,
      total: page === 1 ? 115 : 116,
      items: source.slice((page - 1) * limit, page * limit),
    }),
  });
  assert.equal(result.incomplete, true);
  assert.equal(filterOptionsByApplication(result.records, "a").length, 116);
  assert.deepEqual(
    uniqueStringValues(result.records, (event) => event.action),
    ["CREATE", "UPDATE"],
  );
});

test("deduplicates shifted pages and keeps records from incomplete pages", async () => {
  const pages = [[{ id: "1" }], [{ id: "1" }, { id: "3" }], [{ id: "4" }]];
  const result = await collectPaginatedRecords({
    limit: 2,
    getId: (record) => record.id,
    loadPage: async ({ page, limit }) => ({
      page,
      limit,
      total: 5,
      items: pages[page - 1],
    }),
  });
  assert.equal(result.incomplete, true);
  assert.deepEqual(
    result.records.map((item) => item.id),
    ["1", "3", "4"],
  );
});

test("follows a growing total at most one page beyond the initial range", async () => {
  const calls = [];
  const result = await collectPaginatedRecords({
    limit: 1,
    getId: (record) => record.id,
    loadPage: async ({ page, limit }) => {
      calls.push(page);
      return {
        page,
        limit,
        total: page === 1 ? 2 : 1000,
        items: [{ id: page }],
      };
    },
  });
  assert.deepEqual(calls, [1, 2, 3]);
  assert.equal(result.incomplete, true);
});

test("rejects incompatible pages and missing identifiers", async () => {
  const run = (loadPage) =>
    collectPaginatedRecords({
      limit: 2,
      loadPage,
      getId: (record) => record.id,
    });
  await assert.rejects(
    run(async ({ page, limit }) => ({
      limit,
      total: 3,
      items: [],
      page: page + 1,
    })),
    PaginationCollectionError,
  );
  await assert.rejects(
    run(async ({ page, limit }) => ({
      page,
      limit,
      total: 3,
      items: [{ id: "" }],
    })),
    PaginationCollectionError,
  );
});

test("stops a cancelled collection before loading another page", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(
    collectPaginatedRecords({
      limit: 1,
      signal: controller.signal,
      getId: (record) => record.id,
      loadPage: async ({ page, limit }) => {
        calls += 1;
        controller.abort();
        return { page, limit, total: 2, items: [{ id: page }] };
      },
    }),
    { name: "AbortError" },
  );
  assert.equal(calls, 1);
});
