export const DEFAULT_TABLE_COLUMN_CONFIG = Object.freeze({
  applications: Object.freeze({
    defaultColumns: Object.freeze([
      "name",
      "code",
      "description",
      "icon",
      "route",
      "active",
    ]),
    order: Object.freeze(["id", "name"]),
  }),
  roles: Object.freeze({
    defaultColumns: Object.freeze(["external_name", "description", "active"]),
  }),
  modules: Object.freeze({
    defaultColumns: Object.freeze([
      "external_name",
      "route",
      "icon",
      "display_order",
      "active",
    ]),
  }),
  resources: Object.freeze({
    defaultColumns: Object.freeze(["external_name", "description", "active"]),
  }),
  permissions: Object.freeze({
    defaultColumns: Object.freeze([
      "external_name",
      "permission_code",
      "description",
      "active",
    ]),
  }),
  "role-permissions": Object.freeze({
    defaultColumns: Object.freeze([
      "resource_external_name",
      "permission_code",
      "active",
    ]),
    order: Object.freeze([
      "id",
      "resource_external_name",
      "permission_code",
      "active",
    ]),
  }),
  "role-menus": Object.freeze({
    labels: Object.freeze({
      external_name: "Menú asociado",
    }),
    defaultColumns: Object.freeze(["external_name", "active"]),
  }),
  "role-modules": Object.freeze({
    defaultColumns: Object.freeze(["external_name", "active"]),
  }),
  "module-resources": Object.freeze({
    defaultColumns: Object.freeze(["external_name", "active"]),
  }),
  "user-roles": Object.freeze({
    defaultColumns: Object.freeze(["external_name", "active"]),
  }),
  "menu-elements": Object.freeze({
    labels: Object.freeze({
      external_name_item: "Elemento Asociado",
    }),
    defaultColumns: Object.freeze([
      "external_name_item",
      "display_order",
      "active",
    ]),
  }),
});

export function getDefaultTableColumnConfig(catalogType) {
  return DEFAULT_TABLE_COLUMN_CONFIG[catalogType] ?? null;
}
