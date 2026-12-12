import assert from "node:assert/strict";
import test from "node:test";
import { isAuditDateColumn, splitAuditColumns } from "./auditColumns.js";
import { normalizeTableColumns } from "./normalizeTableColumns.js";

test("separates and orders audit fields without losing column metadata", () => {
  const columns = normalizeTableColumns([
    {
      id: "1",
      createdBy: "creator",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      ipUpdate: "192.0.2.2",
      created_at: "2026-12-10T15:30:00Z",
      updatedAt: "2026-12-11T15:30:00Z",
      name: "Example",
      api_secret: "hidden",
    },
  ]);
  const { regular, audit } = splitAuditColumns(columns);

  assert.deepEqual(
    regular.map(({ key }) => key),
    ["id", "name"],
  );
  assert.deepEqual(
    audit.map(({ key }) => key),
    [
      "createdBy",
      "ip_creation",
      "updated_by",
      "ipUpdate",
      "created_at",
      "updatedAt",
    ],
  );
  assert.equal(
    audit[4],
    columns.find(({ key }) => key === "created_at"),
  );
  assert.deepEqual(
    audit.filter(({ key }) => isAuditDateColumn(key)).map(({ key }) => key),
    ["created_at", "updatedAt"],
  );
});

test("handles missing or partial audit fields without classifying unrelated fields", () => {
  const columns = [{ key: "created_by_name" }, { key: "updatedAt" }];
  const { regular, audit } = splitAuditColumns(columns);
  assert.deepEqual(regular, [columns[0]]);
  assert.deepEqual(audit, [columns[1]]);
  assert.deepEqual(splitAuditColumns([]), { regular: [], audit: [] });
  assert.equal(isAuditDateColumn("created_by"), false);
});
