import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [{
    name: "test-menu-items",
    enforce: "pre",
    resolveId(source) {
      if (source.endsWith("/Snackbar")) return "\0menu-items-test-snackbar";
      if (source.endsWith("/authStore")) return "\0menu-items-test-auth";
    },
    load(id) {
      if (id === "\0menu-items-test-snackbar") {
        return "export const useSnackbar = () => ({ error() {}, success() {}, info() {} });";
      }
      if (id === "\0menu-items-test-auth") {
        return `export const useAuthStore = (selector) => selector({ user: null });
          useAuthStore.getState = () => ({ token: null, refreshToken: null });`;
      }
    },
  }],
});
after(() => server.close());

const { menuItemsService } = await server.ssrLoadModule(
  "/src/modules/administration/services/catalogServices.js",
);
const { CATALOG_SCHEMAS, validateCatalogPayload } = await server.ssrLoadModule(
  "/src/modules/administration/config/catalogSchemas.js",
);
const { getCatalogPermissions } = await server.ssrLoadModule(
  "/src/shared/utils/iamPermissions.js",
);
const { default: CatalogTable } = await server.ssrLoadModule(
  "/src/shared/components/CatalogTable.jsx",
);
const {
  default: CatalogModal, initialValues, buildCatalogPayload, validateScopedCatalogSelections,
} = await server.ssrLoadModule("/src/shared/components/CatalogModal.jsx");

const schema = CATALOG_SCHEMAS["menu-items"];
const app = "4dedef44-9b8f-488d-8c10-f6c296d9025b";
const moduleId = "f5015b9e-41d3-4e06-b900-4d1183eb6ba5";
const otherModuleId = "550e8400-e29b-41d4-a716-446655440002";
const options = {
  applications: [{ id: app, name: "Aplicación", active: true }],
  modules: [
    { id: moduleId, application_id: app, external_name: "Módulo activo", active: true },
    { id: otherModuleId, application_id: app, external_name: "Módulo inactivo", active: false },
    { id: "other", application_id: "other-app", external_name: "Módulo ajeno", active: true },
  ],
};

test("menu item permissions and create validation follow the API contract", () => {
  for (const [code, create, update, status] of [
    ["444", false, false, false], ["644", false, true, false],
    ["755", true, true, false], ["777", true, true, true],
  ]) {
    const profile = { permissions: { iam: { resource_iam_navigation: [code] } } };
    assert.deepEqual(getCatalogPermissions(profile, "menu-items"), { read: true, create, update, status });
  }
  const values = {
    application_id: app, module_id: moduleId, internal_name: "HOME",
    external_name: "Inicio", route: "", icon: "",
  };
  assert.deepEqual(validateCatalogPayload("menu-items", values, "create"), {});
  assert.ok(validateCatalogPayload("menu-items", { ...values, module_id: "" }, "create").module_id);
  assert.ok(validateCatalogPayload("menu-items", { ...values, internal_name: "a".repeat(101) }, "create").internal_name);
  assert.ok(validateCatalogPayload("menu-items", { ...values, external_name: "a".repeat(151) }, "create").external_name);
  assert.deepEqual(validateScopedCatalogSelections(schema, values, "create", null, options), {});
  for (const id of [otherModuleId, "other", "missing"]) {
    assert.ok(validateScopedCatalogSelections(schema, { ...values, module_id: id }, "create", null, options).module_id);
  }
  assert.deepEqual(buildCatalogPayload(schema, values, "create", null), {
    application_id: app, module_id: moduleId, internal_name: "HOME", external_name: "Inicio",
  });
});

test("editing preserves an unchanged or missing module and never changes the application", () => {
  const record = {
    applicationId: app, moduleId: otherModuleId, internal_name: "HOME",
    external_name: "Inicio", route: "/old", icon: null,
  };
  const values = initialValues(schema.editFields, record, schema.fields);
  assert.equal(values.application_id, app);
  assert.equal(values.module_id, otherModuleId);
  assert.equal(values.icon, "");
  assert.deepEqual(validateScopedCatalogSelections(schema, values, "edit", record, options), {});
  assert.deepEqual(buildCatalogPayload(schema, values, "edit", record), {
    internal_name: "HOME", external_name: "Inicio", route: "/old",
  });
  const changed = { ...values, module_id: moduleId, route: "" };
  assert.deepEqual(validateScopedCatalogSelections(schema, changed, "edit", record, options), {});
  assert.deepEqual(buildCatalogPayload(schema, changed, "edit", record), {
    module_id: moduleId, internal_name: "HOME", external_name: "Inicio", route: "",
  });
  assert.ok(validateScopedCatalogSelections(schema, { ...values, module_id: "" }, "edit", record, options).module_id);
  const noModule = { ...record, moduleId: null };
  const emptyValues = initialValues(schema.editFields, noModule, schema.fields);
  assert.deepEqual(validateScopedCatalogSelections(schema, emptyValues, "edit", noModule, options), {});
  assert.deepEqual(validateCatalogPayload("menu-items", buildCatalogPayload(schema, emptyValues, "edit", noModule), "edit"), {});
});

test("table filters by application and create form offers only active modules from that application", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogTable, {
    catalogType: "menu-items", selectedApplicationId: app, applications: options.applications,
    data: [
      { id: "one", applicationId: app, external_name: "Inicio", route: "/", icon: "home", active: true },
      { id: "other", applicationId: "other-app", external_name: "Ajeno", active: true },
      { id: "unknown", external_name: "Sin aplicación", active: true },
    ],
    onView() {}, onEdit() {}, onStatus() {}, onCreate() {}, onRefresh() {},
    canCreate: true, createLabel: "Elemento de Menú",
  }));
  assert.match(html, /Inicio/);
  assert.doesNotMatch(html, /Ajeno|Sin aplicación/);
  assert.match(html, /title="Consultar"/);
  assert.match(html, /title="Editar"/);
  assert.match(html, /title="Desactivar"/);
  assert.match(html, /aria-label="Crear Elemento de Menú"/);

  const modal = renderToStaticMarkup(React.createElement(CatalogModal, {
    isOpen: true, mode: "create", catalogType: "menu-items",
    record: { application_id: app }, options, lockedFields: ["application_id"],
    onClose() {}, onSubmit() {}, getById() {},
  }));
  assert.match(modal, /name="application_id"[^>]*disabled/);
  assert.match(modal, /Módulo activo/);
  assert.doesNotMatch(modal, /Módulo inactivo|Módulo ajeno/);
  assert.match(modal, /lucide-icon-input__preview" aria-hidden="true">—/);

  const edit = renderToStaticMarkup(React.createElement(CatalogModal, {
    isOpen: true, mode: "edit", catalogType: "menu-items",
    record: { id: "item", applicationId: app, moduleId: otherModuleId },
    options, lockedFields: ["application_id"], onClose() {}, onSubmit() {}, getById() {},
  }));
  assert.match(edit, /Módulo inactivo \(no disponible\)/);
});

test("menu item service uses independent item endpoints and status bodies", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, request) => {
    requests.push({ url: String(url), ...request });
    return {
      status: 200, ok: true, headers: { get: () => "application/json" },
      json: async () => requests.length === 1 ? [] : {},
    };
  };
  try {
    const payload = { application_id: app, module_id: moduleId, internal_name: "HOME", external_name: "Inicio" };
    await menuItemsService.getAll();
    await menuItemsService.getById("item/id");
    await menuItemsService.create(payload);
    await menuItemsService.update("item/id", { module_id: moduleId });
    await menuItemsService.updateStatus("item/id", false);
    await menuItemsService.updateStatus("item/id", true);
    assert.ok(requests[0].url.endsWith("/navigation/menu-items?includeInactive=true"));
    assert.ok(requests[1].url.endsWith("/navigation/menu-items/item%2Fid"));
    assert.equal(requests[2].method, "POST");
    assert.deepEqual(JSON.parse(requests[2].body), payload);
    assert.equal(requests[3].method, "PATCH");
    assert.deepEqual(JSON.parse(requests[3].body), { module_id: moduleId });
    assert.ok(requests[4].url.endsWith("/navigation/menu-items/item%2Fid/status"));
    assert.deepEqual(JSON.parse(requests[4].body), { active: false });
    assert.deepEqual(JSON.parse(requests[5].body), { active: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
