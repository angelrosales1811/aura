import assert from "node:assert/strict";
import test from "node:test";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config.js";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas.js";
import { normalizeTableColumns } from "./normalizeTableColumns.js";
import {
  getAssociatedRelationIds,
  getRelationCreateContext,
  normalizeRelationRecord,
  readRelationDetailQuery,
  readRelationIdentifier,
} from "./normalizeRelationRecord.js";

test("reads associated role IDs, including inactive records, without using assignment IDs", () => {
  assert.deepEqual(getAssociatedRelationIds([
    { id: "assignment-1", role_id: "role-1", active: true },
    { id: "assignment-2", roleId: "role-2", active: false },
    { id: "assignment-3", role: { id: "role-3" } },
  ], "role_id"), ["role-1", "role-2", "role-3"]);
  assert.deepEqual(getAssociatedRelationIds([], "role_id"), []);
  assert.throws(() => getAssociatedRelationIds([{ id: "assignment" }], "role_id"), /identificar/);
});

test("derives associated IDs and next order from all menu relation rows", () => {
  assert.deepEqual(getRelationCreateContext([], "menu_item_id", "display_order"), {
    associatedIds: [],
    nextOrder: 0,
  });
  assert.deepEqual(getRelationCreateContext([
    { id: "assignment-1", menu_item_id: "item-1", display_order: 2, active: true },
    { id: "assignment-2", menuItemId: "item-2", displayOrder: "9", active: false },
    { menuItem: { id: "item-3" }, display_order: 0 },
  ], "menu_item_id", "display_order"), {
    associatedIds: ["item-1", "item-2", "item-3"],
    nextOrder: 10,
  });
  assert.throws(
    () => getRelationCreateContext([{ id: "assignment", display_order: 1 }], "menu_item_id", "display_order"),
    /identificar/,
  );
  assert.throws(
    () => getRelationCreateContext([{ menu_item_id: "item", display_order: "invalid" }], "menu_item_id", "display_order"),
    /orden/,
  );
});

test("requires the selected resource when building role-permission detail parameters", () => {
  const { detailIdField, detailQueryFields: fields } =
    RELATION_SCHEMAS["role-permissions"];
  assert.equal(
    readRelationIdentifier({ id: "assignment", permission_id: "permission" }, detailIdField),
    "permission",
  );
  assert.equal(readRelationIdentifier({ id: "assignment" }, detailIdField), undefined);
  assert.deepEqual(
    readRelationDetailQuery({ id: "assignment", resource_id: "resource" }, fields),
    { resourceId: "resource" },
  );
  assert.deepEqual(
    readRelationDetailQuery({ resourceId: "other-resource" }, fields),
    { resourceId: "other-resource" },
  );
  assert.deepEqual(
    readRelationDetailQuery({ resource: { id: "resource" } }, fields),
    { resourceId: "resource" },
  );
  assert.throws(
    () => readRelationDetailQuery({ id: "assignment" }, fields),
    /identificar la relación/,
  );
});

test("reads the related module ID instead of the assignment ID", () => {
  for (const record of [
    { id: "assignment", module_id: "module" },
    { id: "assignment", moduleId: "module" },
    { id: "assignment", module: { id: "module" } },
  ]) {
    assert.equal(readRelationIdentifier(record, "module_id"), "module");
  }
  assert.equal(readRelationIdentifier({ id: "assignment" }, "module_id"), undefined);
});

test("reads the selected menu ID instead of the assignment ID", () => {
  const field = RELATION_SCHEMAS["role-menus"].detailIdField;
  for (const record of [
    { id: "assignment", menu_id: "menu" },
    { id: "assignment", menuId: "menu" },
    { id: "assignment", menu: { id: "menu" } },
  ]) {
    assert.equal(readRelationIdentifier(record, field), "menu");
  }
  assert.equal(readRelationIdentifier({ id: "assignment" }, field), undefined);
});

test("uses the menu item ID for requests but preserves the detail assignment ID", () => {
  const field = RELATION_SCHEMAS["menu-elements"].detailIdField;
  for (const record of [
    { id: "assignment", menu_item_id: "item" },
    { id: "assignment", menuItemId: "item" },
    { id: "assignment", menuItem: { id: "item" } },
  ]) {
    assert.equal(readRelationIdentifier(record, field), "item");
  }
  assert.equal(readRelationIdentifier({ id: "assignment" }, field), undefined);
  const record = {
    id: "assignment",
    menu_item_id: "item",
    displayOrder: 2,
    menuItemName: "Elemento",
  };
  assert.equal(normalizeRelationRecord(record, "menu-elements").id, "assignment");
  const detail = normalizeRelationRecord(record, "menu-elements", { preserveId: true });
  assert.equal(detail.id, "assignment");
  assert.equal(detail.display_order, 2);
  assert.equal(detail.menu_item_name, "Elemento");
});

test("reads the related resource ID instead of the assignment ID", () => {
  for (const record of [
    { id: "assignment", resource_id: "resource" },
    { id: "assignment", resourceId: "resource" },
    { id: "assignment", resource: { id: "resource" } },
  ]) {
    assert.equal(readRelationIdentifier(record, "resource_id"), "resource");
  }
  assert.equal(readRelationIdentifier({ id: "assignment" }, "resource_id"), undefined);
});

test("keeps role-permission fields from the API without synthesizing names", () => {
  const normalized = normalizeRelationRecord({
    id: "assignment-1",
    role_id: "role-1",
    resource_id: "resource-1",
    permission_id: "permission-1",
    application_id: "application-1",
    active: true,
    permission_code: "444",
    role_name: "Administrador",
    resource_name: "Usuarios",
    application_name: "Gestión de accesos",
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    ip_creation: "192.0.2.1",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_update: "192.0.2.2",
  }, "role-permissions");
  assert.equal(normalized.id, "assignment-1");
  assert.equal(Object.hasOwn(normalized, "internal_name"), false);
  assert.equal(Object.hasOwn(normalized, "external_name"), false);

  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("role-permissions"),
  );
  assert.deepEqual(
    columns.filter((column) => column.defaultVisible).map((column) => column.key),
    ["role_name", "resource_name", "permission_code", "active"],
  );
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "role_id",
    "resource_id",
    "permission_id",
    "application_id",
    "role_name",
    "resource_name",
    "permission_code",
    "application_name",
    "active",
    "created_by",
    "created_at",
    "ip_creation",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(columns.map(({ label }) => label), [
    "ID",
    "ID ROL",
    "ID RECURSO",
    "ID PERMISO",
    "ID APLICACIÓN",
    "ROL ASOCIADO",
    "RECURSO ASOCIADO",
    "CÓDIGO DE PERMISO",
    "APLICACIÓN ASOCIADA",
    "STATUS",
    "CREADO POR",
    "FECHA DE CREACIÓN",
    "IP DE CREACIÓN",
    "ACTUALIZADO POR",
    "FECHA DE ACTUALIZACIÓN",
    "IP DE ACTUALIZACIÓN",
  ]);
  assert.ok(
    columns.findIndex((column) => column.key === "permission_code") <
      columns.findIndex((column) => column.key === "active"),
  );
});

test("keeps role-menu assignment IDs and configures its columns", () => {
  const normalized = normalizeRelationRecord({
    id: "assignment-1",
    role_id: "role-1",
    menu_id: "menu-1",
    application_id: "application-1",
    role_name: "Administrador",
    menu_name: "Administración",
    application_name: "Gestión de accesos",
    active: true,
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    ip_creation: "192.0.2.1",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_update: "192.0.2.2",
  }, "role-menus");
  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("role-menus"),
  );

  assert.equal(normalized.id, "assignment-1");
  assert.equal(normalized.menu_id, "menu-1");
  assert.equal(Object.hasOwn(normalized, "external_name"), false);
  assert.equal(Object.hasOwn(normalized, "internal_name"), false);
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "role_id",
    "menu_id",
    "application_id",
    "role_name",
    "menu_name",
    "application_name",
    "active",
    "created_by",
    "created_at",
    "ip_creation",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(
    columns.filter(({ defaultVisible }) => defaultVisible).map(({ key }) => key),
    ["role_name", "menu_name", "active"],
  );
  assert.deepEqual(columns.map(({ label }) => label), [
    "ID",
    "ID ROL",
    "ID MENÚ",
    "ID APLICACIÓN",
    "ROL ASOCIADO",
    "MENÚ ASOCIADO",
    "APLICACIÓN ASOCIADA",
    "STATUS",
    "CREADO POR",
    "FECHA DE CREACIÓN",
    "IP DE CREACIÓN",
    "ACTUALIZADO POR",
    "FECHA DE ACTUALIZACIÓN",
    "IP DE ACTUALIZACIÓN",
  ]);
});

test("normalizes menu element aliases into the configured API columns", () => {
  const record = {
    id: "menu-item-1",
    menu_id: "menu-1",
    menu_item_id: "menu-item-1",
    applicationId: "app-1",
    menu_name: "Administración",
    nombre: "Aplicaciones",
    application_name: "Gestión de accesos",
    displayOrder: 2,
    description: "Menú de aplicaciones",
    active: true,
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    ip_creation: "192.0.2.1",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_update: "192.0.2.2",
  };
  const normalized = normalizeRelationRecord(record, "menu-elements");
  const config = getDefaultTableColumnConfig("menu-elements");
  const columns = normalizeTableColumns([normalized], config);

  assert.equal(normalized.menu_item_name, "Aplicaciones");
  assert.equal(normalized.display_order, 2);
  assert.equal(Object.hasOwn(normalized, "nombre"), false);
  assert.equal(Object.hasOwn(normalized, "external_name_item"), false);
  assert.equal(Object.hasOwn(normalized, "displayOrder"), false);
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "menu_id",
    "menu_item_id",
    "applicationId",
    "menu_name",
    "menu_item_name",
    "application_name",
    "display_order",
    "description",
    "active",
    "created_by",
    "created_at",
    "ip_creation",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(
    columns.filter(({ defaultVisible }) => defaultVisible).map(({ key }) => key),
    ["menu_name", "menu_item_name", "display_order", "active"],
  );
  assert.equal(
    columns.find(({ key }) => key === "menu_item_name").label,
    "ELEMENTO DE MENÚ ASOCIADO",
  );
  assert.deepEqual(columns.map(({ label }) => label), [
    "ID",
    "ID MENÚ",
    "ID ELEMENTO DE MENÚ",
    "ID APLICACIÓN",
    "MENÚ ASOCIADO",
    "ELEMENTO DE MENÚ ASOCIADO",
    "APLICACIÓN ASOCIADA",
    "ORDEN DE VISUALIZACIÓN",
    "DESCRIPCIÓN",
    "STATUS",
    "CREADO POR",
    "FECHA DE CREACIÓN",
    "IP DE CREACIÓN",
    "ACTUALIZADO POR",
    "FECHA DE ACTUALIZACIÓN",
    "IP DE ACTUALIZACIÓN",
  ]);
});

test("keeps user-role assignment IDs and configures its columns", () => {
  const normalized = normalizeRelationRecord({
    id: "assignment-1",
    user_id: "user-1",
    role_id: "role-1",
    user_name: "user@example.com",
    role_name: "Administrador",
    active: true,
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_creation: "192.0.2.1",
    ip_update: "192.0.2.2",
  }, "user-roles");
  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("user-roles"),
  );

  assert.equal(normalized.id, "assignment-1");
  assert.equal(normalized.user_name, "user@example.com");
  assert.equal(normalized.role_name, "Administrador");
  assert.equal(Object.hasOwn(normalized, "external_name"), false);
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "user_id",
    "role_id",
    "user_name",
    "role_name",
    "active",
    "created_by",
    "created_at",
    "updated_by",
    "updated_at",
    "ip_creation",
    "ip_update",
  ]);
  assert.deepEqual(
    columns.filter(({ defaultVisible }) => defaultVisible).map(({ key }) => key),
    ["user_name", "role_name", "active"],
  );
  assert.deepEqual(
    columns.map(({ label }) => label),
    [
      "ID",
      "ID USUARIO",
      "ID ROL",
      "USUARIO ASOCIADO",
      "ROL ASOCIADO",
      "STATUS",
      "CREADO POR",
      "FECHA CREACIÓN",
      "ACTUALIZADO POR",
      "FECHA DE ACTUALIZACIÓN",
      "IP DE CREACIÓN",
      "IP DE ACTUALIZACIÓN",
    ],
  );
});

test("keeps role-module assignment IDs and configures its columns", () => {
  const normalized = normalizeRelationRecord({
    id: "assignment-1",
    role_id: "role-1",
    module_id: "module-1",
    application_id: "application-1",
    role_name: "Administrador",
    module_name: "Usuarios",
    application_name: "Gestión de accesos",
    active: true,
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    ip_creation: "192.0.2.1",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_update: "192.0.2.2",
  }, "role-modules");
  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("role-modules"),
  );

  assert.equal(normalized.id, "assignment-1");
  assert.equal(normalized.module_id, "module-1");
  assert.equal(Object.hasOwn(normalized, "external_name"), false);
  assert.equal(Object.hasOwn(normalized, "internal_name"), false);
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "role_id",
    "module_id",
    "application_id",
    "role_name",
    "module_name",
    "application_name",
    "active",
    "created_by",
    "created_at",
    "ip_creation",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(
    columns.filter(({ defaultVisible }) => defaultVisible).map(({ key }) => key),
    ["role_name", "module_name", "active"],
  );
  assert.deepEqual(
    columns.map(({ label }) => label),
    [
      "ID",
      "ID ROL",
      "ID MÓDULO",
      "ID APLICACIÓN",
      "ROL ASOCIADO",
      "MÓDULO ASOCIADO",
      "APLICACIÓN ASOCIADA",
      "STATUS",
      "CREADO POR",
      "FECHA CREACIÓN",
      "IP DE CREACIÓN",
      "ACTUALIZADO POR",
      "FECHA ACTUALIZACIÓN",
      "IP DE ACTUALIZACIÓN",
    ],
  );
});

test("keeps module-resource assignment IDs and configures its columns", () => {
  const normalized = normalizeRelationRecord({
    id: "assignment-1",
    module_id: "module-1",
    resource_id: "resource-1",
    module_name: "Administración",
    resource_name: "Usuarios",
    active: true,
    created_by: "admin",
    created_at: "2026-12-10T15:30:00Z",
    ip_creation: "192.0.2.1",
    updated_by: "admin",
    updated_at: "2026-12-11T15:30:00Z",
    ip_update: "192.0.2.2",
  }, "module-resources");
  const columns = normalizeTableColumns(
    [normalized],
    getDefaultTableColumnConfig("module-resources"),
  );

  assert.equal(normalized.id, "assignment-1");
  assert.equal(normalized.resource_id, "resource-1");
  assert.equal(Object.hasOwn(normalized, "external_name"), false);
  assert.equal(Object.hasOwn(normalized, "internal_name"), false);
  assert.deepEqual(columns.map(({ key }) => key), [
    "id",
    "module_id",
    "resource_id",
    "module_name",
    "resource_name",
    "active",
    "created_by",
    "created_at",
    "ip_creation",
    "updated_by",
    "updated_at",
    "ip_update",
  ]);
  assert.deepEqual(
    columns.filter(({ defaultVisible }) => defaultVisible).map(({ key }) => key),
    ["module_name", "resource_name", "active"],
  );
  assert.deepEqual(
    columns.map(({ label }) => label),
    [
      "ID",
      "ID MÓDULO",
      "ID RECURSO",
      "MÓDULO ASOCIADO",
      "RECURSO ASOCIADO",
      "STATUS",
      "CREADO POR",
      "FECHA DE CREACIÓN",
      "IP DE CREACIÓN",
      "ACTUALIZADO POR",
      "FECHA DE ACTUALIZACIÓN",
      "IP DE ACTUALIZACIÓN",
    ],
  );
});
