import assert from "node:assert/strict";
import test from "node:test";
import { nextCatalogSort, sortCatalogRows } from "./catalogSorting.js";

test("cycles nested sort directions without changing priority of other columns", () => {
  let sorts = nextCatalogSort([], "entity");
  sorts = nextCatalogSort(sorts, "id");
  assert.deepEqual(sorts, [
    { column: "entity", direction: "asc" },
    { column: "id", direction: "asc" },
  ]);
  sorts = nextCatalogSort(sorts, "entity");
  assert.deepEqual(sorts, [
    { column: "entity", direction: "desc" },
    { column: "id", direction: "asc" },
  ]);
  assert.deepEqual(nextCatalogSort(sorts, "entity"), [
    { column: "id", direction: "asc" },
  ]);
});

test("sorts the entire collection by priority, including numeric strings, dates and nulls", () => {
  const rows = [
    { id: "10", entity: "a", date: "2026-01-03T00:00:00Z" },
    { id: "2", entity: "a", date: "2026-01-01T00:00:00Z" },
    { id: "3", entity: "b", date: null },
    { id: "1", entity: "a", date: "2026-01-03T00:00:00Z" },
  ];
  const result = sortCatalogRows(rows, [
    { column: "entity", direction: "asc" },
    { column: "date", direction: "desc" },
    { column: "id", direction: "asc" },
  ]);
  assert.deepEqual(
    result.map((row) => row.id),
    ["1", "10", "2", "3"],
  );
  assert.equal(rows[0].id, "10");
  assert.equal(
    sortCatalogRows(rows, [{ column: "date", direction: "desc" }]).at(-1).id,
    "3",
  );
});
