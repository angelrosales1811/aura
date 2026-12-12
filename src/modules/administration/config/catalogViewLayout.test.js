import assert from "node:assert/strict";
import test from "node:test";
import { getCatalogViewFieldLabel } from "./catalogViewLayout.js";

test("labels external names for each administration entity", () => {
  for (const [catalogType, label] of [
    ["applications", "Nombre de la aplicación"],
    ["roles", "Nombre del rol"],
    ["modules", "Nombre del módulo"],
    ["resources", "Nombre del recurso"],
    ["permissions", "Nombre del permiso"],
  ]) {
    assert.equal(
      getCatalogViewFieldLabel(catalogType, "external_name", "Nombre visible"),
      label,
    );
    assert.equal(
      getCatalogViewFieldLabel(catalogType, "externalName", "Nombre"),
      label,
    );
  }
});

test("standardizes internal names in every administration catalog", () => {
  for (const catalogType of [
    "applications",
    "roles",
    "modules",
    "resources",
    "permissions",
  ]) {
    assert.equal(
      getCatalogViewFieldLabel(catalogType, "internal_name", "Otro nombre"),
      "Nombre interno",
    );
    assert.equal(
      getCatalogViewFieldLabel(catalogType, "internalName", "Internal Name"),
      "Nombre interno",
    );
  }
});

test("preserves labels of other fields and unknown catalog types", () => {
  assert.equal(getCatalogViewFieldLabel("roles", "name", "Nombre"), "Nombre");
  assert.equal(
    getCatalogViewFieldLabel(
      "roles",
      "external_name_application",
      "Aplicación",
    ),
    "Aplicación",
  );
  assert.equal(
    getCatalogViewFieldLabel("unknown", "external_name", "Nombre"),
    "Nombre",
  );
});
