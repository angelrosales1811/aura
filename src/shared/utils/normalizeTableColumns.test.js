import assert from "node:assert/strict";
import test from "node:test";
import {
  formatTableColumnValue,
  groupFirstMatchingTableColumns,
  normalizeTableColumns,
  prioritizeTableColumns,
  resolveTableColumnLabel,
} from "./normalizeTableColumns.js";
import { getAdministrationTableColumns } from "../../modules/administration/config/administrationTableColumns.js";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config.js";
import { CATALOG_VIEW_IDENTITY_GROUPS } from "../../modules/administration/config/catalogViewLayout.js";

test("groups four columns in order when both application and permission code exist", () => {
  const columns = normalizeTableColumns([{
    route: "/iam",
    applicationId: null,
    internalName: "internal",
    external_name: "External",
    permissionCode: "777",
    description: "Description",
  }]);
  const original = [...columns];
  const { grouped, remaining } = groupFirstMatchingTableColumns(
    columns,
    CATALOG_VIEW_IDENTITY_GROUPS,
  );
  assert.deepEqual(grouped.map(({ key }) => key), [
    "external_name", "internalName", "applicationId", "permissionCode",
  ]);
  assert.deepEqual(
    remaining,
    columns.filter((column) => !grouped.includes(column)),
  );
  assert.deepEqual(columns, original);
});

test("groups either available three-column combination", () => {
  const columns = [
    { key: "external_name" },
    { key: "internal_name" },
    { key: "application_id" },
    { key: "permission_code" },
    { key: "description" },
  ];
  for (const excluded of ["application_id", "permission_code"]) {
    const input = columns.filter((column) => column.key !== excluded);
    const { grouped, remaining } = groupFirstMatchingTableColumns(
      input,
      CATALOG_VIEW_IDENTITY_GROUPS,
    );
    assert.deepEqual(grouped.map(({ key }) => key), [
      "external_name",
      "internal_name",
      excluded === "application_id" ? "permission_code" : "application_id",
    ]);
    assert.deepEqual(remaining.map(({ key }) => key), ["description"]);
  }
});

test("keeps all columns unchanged if no group is complete", () => {
  const columns = [
    { key: "external_name" },
    { key: "internal_name" },
    { key: "application_id" },
    { key: "permission_code" },
    { key: "description" },
  ];
  for (const excluded of [
    ["external_name"],
    ["internal_name"],
    ["application_id", "permission_code"],
  ]) {
    const incomplete = columns.filter((column) => !excluded.includes(column.key));
    const { grouped, remaining } = groupFirstMatchingTableColumns(
      incomplete,
      CATALOG_VIEW_IDENTITY_GROUPS,
    );
    assert.deepEqual(grouped, []);
    assert.deepEqual(remaining, incomplete);
  }
});

test("prioritizes requested fields without changing the order of other columns", () => {
  const columns = [
    { key: "application_id" },
    { key: "internal_name" },
    { key: "externalName" },
    { key: "description" },
  ];

  assert.deepEqual(
    prioritizeTableColumns(columns, ["external_name"]).map(({ key }) => key),
    ["externalName", "application_id", "internal_name", "description"],
  );
  assert.deepEqual(
    prioritizeTableColumns(columns, ["external_name", "internalName"]).map(
      ({ key }) => key,
    ),
    ["externalName", "internal_name", "application_id", "description"],
  );
  assert.deepEqual(
    prioritizeTableColumns(
      columns.filter(({ key }) => key !== "externalName"),
      ["external_name", "internal_name"],
    ).map(({ key }) => key),
    ["internal_name", "application_id", "description"],
  );
  assert.deepEqual(columns.map(({ key }) => key), [
    "application_id", "internal_name", "externalName", "description",
  ]);
  assert.deepEqual(prioritizeTableColumns(columns, ["missing"]), columns);
});

test("orders real foreign keys, names, status, additional fields and audit", () => {
  const records = [{
    ip_update: "192.0.2.2",
    description: "Aplicación principal",
    active: true,
    external_name_application: "Administración",
    external_name_item: "Inicio",
    external_name: "Administración",
    internal_name: "iam_admin",
    user_id: "user-1",
    applicationId: "application-1",
    id: "record-1",
    created_by: "user-2",
    created_at: "2026-12-10T15:30:00Z",
    updated_by: "user-3",
    updated_at: "2026-12-11T15:30:00Z",
    permission_code: "644",
    api_secret: "not for display",
    custom_id: "not a configured foreign key",
  }];
  const original = structuredClone(records);
  const columns = normalizeTableColumns(records, {
    foreignKeys: ["applicationId", "user_id"],
  });

  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "applicationId",
    "user_id",
    "internal_name",
    "external_name",
    "external_name_item",
    "external_name_application",
    "active",
    "custom_id",
    "description",
    "permission_code",
    "created_by",
    "created_at",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(records, original);
});

test("labels configured columns before global and generic labels", () => {
  assert.equal(
    resolveTableColumnLabel("external_name", {
      labels: { external_name: "Nombre del sistema" },
    }),
    "Nombre del sistema",
  );
  assert.equal(resolveTableColumnLabel("external_name"), "Nombre");
  assert.equal(
    resolveTableColumnLabel("external_name_item"),
    "Nombre del elemento",
  );
  assert.equal(resolveTableColumnLabel("application_id"), "ID aplicación");
  assert.equal(resolveTableColumnLabel("active"), "Status");
  assert.equal(resolveTableColumnLabel("created_at"), "Fecha creación");
  assert.equal(resolveTableColumnLabel("moduleDisplayMode"), "Module Display Mode");
});

test("keeps the Applications name second after ID and visible by default", () => {
  const columns = normalizeTableColumns(
    [{
      active: true,
      description: "IAM applications",
      id: "application-1",
      name: "Administration",
    }],
    {
      ...getAdministrationTableColumns("applications"),
      ...getDefaultTableColumnConfig("applications"),
    },
  );

  assert.deepEqual(
    columns.slice(0, 2).map((column) => column.key),
    ["id", "name"],
  );
  assert.equal(columns[1].label, "Nombre");
  assert.equal(columns[1].defaultVisible, true);
});

test("labels only the role-menus name column as Menú asociado", () => {
  const columns = normalizeTableColumns(
    [{ external_name: "Administración", active: true }],
    getDefaultTableColumnConfig("role-menus"),
  );
  const nameColumn = columns.find((column) => column.key === "external_name");

  assert.equal(nameColumn.label, "Menú asociado");
  assert.equal(nameColumn.defaultVisible, true);
  assert.equal(resolveTableColumnLabel("external_name"), "Nombre");
});

test("defaults hide identifiers, internal names, and audit but keep business columns", () => {
  const columns = normalizeTableColumns([{
    id: "record-1",
    application_id: "application-1",
    internal_name: "iam_admin",
    external_name: "Administrador",
    external_name_item: "Inicio",
    active: true,
    description: "Descripción",
    created_at: "2026-12-10T15:30:00Z",
  }]);

  const defaults = columns
    .filter((column) => column.defaultVisible)
    .map((column) => column.key);
  assert.deepEqual(defaults, [
    "external_name",
    "external_name_item",
    "active",
    "description",
  ]);
  assert.ok(columns.some((column) => column.key === "application_id"));
  assert.equal(columns.find((column) => column.key === "application_id").defaultVisible, false);
  assert.ok(!columns.some((column) => column.key === "api_secret"));
});

test("keeps dynamic columns from all records without creating configured-only columns", () => {
  const records = [
    { external_name: "Primero", first_dynamic_field: "A" },
    { additional_field: "B", external_name: "Segundo" },
  ];
  const original = structuredClone(records);
  const columns = normalizeTableColumns(records, {
    columns: ["not_returned_by_api"],
  });

  assert.deepEqual(columns.map(({ key }) => key), [
    "external_name",
    "additional_field",
    "first_dynamic_field",
  ]);
  assert.deepEqual(records, original);
});

test("falls back to available safe columns when every returned column is hidden by default", () => {
  const columns = normalizeTableColumns([{
    id: "record-1",
    internal_name: "internal",
    created_at: "2026-12-10T15:30:00Z",
  }]);

  assert.deepEqual(
    columns.filter((column) => column.defaultVisible).map((column) => column.key),
    ["id", "internal_name", "created_at"],
  );
});

test("uses field formatters only for display and keeps unknown values safe", () => {
  const [column] = normalizeTableColumns([{ created_at: "2026-12-10T15:30:00Z" }]);
  assert.equal(
    formatTableColumnValue("2026-12-10T15:30:00Z", column),
    "10/12/2026 - 09:30:00 UTC-6 CDMX",
  );
  assert.equal(
    formatTableColumnValue({ nested: true }, {}),
    '{\n  "nested": true\n}',
  );
});
