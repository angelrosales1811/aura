import { normalizePropertyName } from "../../../shared/utils/normalizeTableColumns.js";

export const CATALOG_VIEW_IDENTITY_GROUPS = Object.freeze([
  Object.freeze([
    "external_name",
    "internal_name",
    "application_id",
    "permission_code",
  ]),
  Object.freeze(["external_name", "internal_name", "application_id"]),
  Object.freeze(["external_name", "internal_name", "permission_code"]),
]);

export const CATALOG_VIEW_FIELD_SPANS = new Map([
  ["name", 2],
  ["external_name", 2],
  ["internal_name", 2],
  ["code", 2],
  ["description", 4],
]);

export const CATALOG_EXTERNAL_NAME_LABELS = Object.freeze({
  applications: "Nombre de la aplicación",
  roles: "Nombre del rol",
  modules: "Nombre del módulo",
  resources: "Nombre del recurso",
  permissions: "Nombre del permiso",
});

export function getCatalogViewFieldLabel(catalogType, field, fallbackLabel) {
  const normalized = normalizePropertyName(field);
  if (normalized === "external_name") {
    return CATALOG_EXTERNAL_NAME_LABELS[catalogType] ?? fallbackLabel;
  }
  if (normalized === "internal_name") return "Nombre interno";
  return fallbackLabel;
}
