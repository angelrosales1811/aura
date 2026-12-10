import assert from "node:assert/strict";
import test from "node:test";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config.js";
import {
  normalizeTableColumns,
  resolveTableColumnLabel,
} from "./normalizeTableColumns.js";
import { normalizeRelationRecord } from "./normalizeRelationRecord.js";

test("keeps role-permission fields from the API without synthesizing names", () => {
  const record = {
    id: "relation-1",
    role_id: "role-1",
    resource_id: "resource-1",
    permission_id: "permission-1",
    active: true,
    resource_internal_name: "resource_users",
    resource_external_name: "Usuarios",
    permission_internal_name: "READ",
    permission_code: "444",
  };

  const normalized = normalizeRelationRecord(record, "role-permissions");
  assert.equal(Object.hasOwn(normalized, "internal_name"), false);
  assert.equal(Object.hasOwn(normalized, "external_name"), false);

  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("role-permissions"),
  );
  assert.deepEqual(
    columns.filter((column) => column.defaultVisible).map((column) => column.key),
    ["resource_external_name", "permission_code", "active"],
  );
  assert.ok(
    columns.findIndex((column) => column.key === "resource_external_name") <
      columns.findIndex((column) => column.key === "active"),
  );
  assert.ok(
    columns.findIndex((column) => column.key === "permission_code") <
      columns.findIndex((column) => column.key === "active"),
  );
});

test("normalizes menu element name aliases into one labeled column", () => {
  const record = {
    id: "menu-item-1",
    internal_name: "menu_item_applications",
    nombre: "Aplicaciones",
    route: "/administracion/aplicaciones",
    active: true,
    applicationId: "app-1",
  };
  const normalized = normalizeRelationRecord(record, "menu-elements");
  const config = getDefaultTableColumnConfig("menu-elements");
  const columns = normalizeTableColumns([normalized], config);

  assert.equal(normalized.external_name_item, "Aplicaciones");
  assert.equal(Object.hasOwn(normalized, "nombre"), false);
  assert.equal(Object.hasOwn(normalized, "external_name"), false);
  assert.equal(
    columns.filter((column) => column.label === "Elemento Asociado").length,
    1,
  );
  assert.equal(
    resolveTableColumnLabel("external_name_item", config),
    "Elemento Asociado",
  );
  assert.equal(
    columns.find((column) => column.key === "external_name_item").defaultVisible,
    true,
  );
});
