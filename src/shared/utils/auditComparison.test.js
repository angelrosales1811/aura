import assert from "node:assert/strict";
import test from "node:test";
import { compareArraysByKey, compareObjects } from "./auditComparison.js";

test("compares nested fields, falsy values, null, and missing properties without mutation", () => {
  const before = {
    active: true,
    zero: 0,
    nested: { value: "1", removed: null },
    updated_at: "a",
  };
  const after = {
    active: false,
    zero: 0,
    nested: { value: 1, added: "" },
    updated_at: "b",
  };
  const original = structuredClone(before);
  const result = compareObjects(before, after, {
    metadataFields: ["updated_at"],
  });
  const byPath = Object.fromEntries(
    result.differences.map((entry) => [entry.path, entry]),
  );
  assert.equal(byPath.active.type, "MODIFIED");
  assert.equal(byPath.zero.type, "UNCHANGED");
  assert.equal(byPath["nested.value"].type, "MODIFIED");
  assert.equal(byPath["nested.removed"].type, "REMOVED");
  assert.equal(byPath["nested.removed"].oldValue, null);
  assert.equal(byPath["nested.added"].newValue, "");
  assert.equal(byPath.updated_at.metadata, true);
  assert.deepEqual(before, original);
  assert.equal(compareObjects(null, {}).differences[0].type, "MODIFIED");
  assert.equal(
    compareObjects({ a: 1, b: 2 }, { b: 2, a: 1 }).differences.every(
      (entry) => entry.type === "UNCHANGED",
    ),
    true,
  );
});

test("matches keyed relationships and reports order changes without creating or removing entities", () => {
  const before = [
    { menuItemId: "a", displayOrder: 0 },
    { menuItemId: "b", displayOrder: 1 },
  ];
  const after = [
    { menuItemId: "b", displayOrder: 0 },
    { menuItemId: "a", displayOrder: 1 },
  ];
  const result = compareArraysByKey(before, after, (item) => item.menuItemId);
  const changes = result.entries.flatMap((entry) => entry.changes);
  assert.equal(result.issues.length, 0);
  assert.equal(
    changes.filter(
      (entry) => entry.field === "displayOrder" && entry.type === "MODIFIED",
    ).length,
    2,
  );
  assert.equal(
    changes.some((entry) => entry.type === "ADDED" || entry.type === "REMOVED"),
    false,
  );
});

test("does not arbitrarily match missing or duplicate relationship keys", () => {
  const duplicate = compareArraysByKey(
    [{ id: "x" }, { id: "x" }],
    [{ id: "x" }],
    (item) => item.id,
  );
  assert.equal(duplicate.entries.length, 0);
  assert.match(duplicate.issues[0], /duplicado/);
  const missing = compareArraysByKey([{}], [{ id: "x" }], (item) => item.id);
  assert.equal(missing.entries.length, 0);
  assert.match(missing.issues[0], /sin identificador/);
});

test("detects deep arrays without pretending their indexes are entity identities", () => {
  const result = compareObjects(
    { values: [1, { n: 2 }] },
    { values: [1, { n: 3 }] },
  );
  assert.equal(result.differences[0].path, "values");
  assert.equal(result.differences[0].type, "MODIFIED");
});
