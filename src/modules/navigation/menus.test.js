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
    name: "test-menus",
    enforce: "pre",
    resolveId(source) {
      if (source.endsWith("/Snackbar")) return "\0menus-test-snackbar";
      if (source.endsWith("/authStore")) return "\0menus-test-auth";
    },
    load(id) {
      if (id === "\0menus-test-snackbar") {
        return "export const useSnackbar = () => ({ error() {}, success() {}, info() {} });";
      }
      if (id === "\0menus-test-auth") {
        return `export const useAuthStore = (selector) => selector({ user: null });
          useAuthStore.getState = () => ({ token: null, refreshToken: null });`;
      }
    },
  }],
});
after(() => server.close());

const { getNextMenuOrder } = await server.ssrLoadModule(
  "/src/modules/navigation/utils/menuOrder.js",
);
const { menusService } = await server.ssrLoadModule(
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
const { default: CatalogModal } = await server.ssrLoadModule(
  "/src/shared/components/CatalogModal.jsx",
);

test("suggests the next order within the selected application including inactive menus", () => {
  const records = [
    { application_id: "app", display_order: 2, active: true },
    { applicationId: "app", displayOrder: 8, active: false },
    { application_id: "other", display_order: 50, active: true },
  ];
  assert.equal(getNextMenuOrder(records, "app"), 9);
  assert.equal(getNextMenuOrder(records, "empty"), 0);
  assert.throws(() => getNextMenuOrder([{ display_order: 1 }], "app"), /aplicación/);
  for (const display_order of [null, "", -1, 1.5, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => getNextMenuOrder([{ application_id: "app", display_order }], "app"), /orden/);
  }
});

test("uses navigation permissions and validates the documented menu fields", () => {
  for (const [code, create, update, status] of [
    ["444", false, false, false],
    ["644", false, true, false],
    ["755", true, true, false],
    ["777", true, true, true],
  ]) {
    const profile = { permissions: { iam: { resource_iam_navigation: [code] } } };
    assert.deepEqual(getCatalogPermissions(profile, "menus"), { read: true, create, update, status });
  }
  const payload = {
    internal_name: "ADMIN", external_name: "Administración", display_order: 0,
    application_id: "8d0f7816-f64d-4f01-b6bc-c21192ee6f06",
  };
  assert.deepEqual(validateCatalogPayload("menus", payload, "create"), {});
  assert.ok(validateCatalogPayload("menus", { ...payload, display_order: -1 }, "create").display_order);
  assert.ok(validateCatalogPayload("menus", { ...payload, display_order: 1.5 }, "create").display_order);
  assert.ok(validateCatalogPayload("menus", { ...payload, application_id: "" }, "create").application_id);
  assert.ok(!CATALOG_SCHEMAS.menus.editFields.includes("application_id"));
});

test("renders filtered menus and locks the application in the create form", () => {
  const common = {
    catalogType: "menus",
    data: [
      { id: "one", application_id: "app", external_name: "Visible", icon: "settings", display_order: 3, active: true },
      { id: "two", application_id: "other", external_name: "Otra aplicación", active: true },
      { id: "missing", external_name: "Sin aplicación", active: true },
    ],
    applications: [{ id: "app", name: "Aplicación" }],
    onView() {}, onEdit() {}, onStatus() {}, onCreate() {}, onRefresh() {},
    canCreate: true, createLabel: "Menú",
  };
  const unselected = renderToStaticMarkup(React.createElement(CatalogTable, common));
  assert.match(unselected, /Seleccione una aplicación/);
  assert.doesNotMatch(unselected, /Visible/);
  const html = renderToStaticMarkup(React.createElement(CatalogTable, {
    ...common, selectedApplicationId: "app",
  }));
  assert.match(html, /Visible/);
  assert.doesNotMatch(html, /Otra aplicación|Sin aplicación/);
  assert.match(html, /title="Consultar"/);
  assert.match(html, /title="Editar"/);
  assert.match(html, /title="Desactivar"/);
  assert.match(html, /aria-label="Crear Menú"/);

  const modal = renderToStaticMarkup(React.createElement(CatalogModal, {
    isOpen: true, mode: "create", catalogType: "menus",
    record: { application_id: "app", display_order: 9 },
    options: { applications: common.applications, modules: [] },
    lockedFields: ["application_id"], onClose() {}, onSubmit() {}, getById() {},
  }));
  assert.match(modal, /name="display_order"[^>]*value="9"/);
  assert.match(modal, /name="application_id"[^>]*disabled/);
});

test("menu service uses the navigation endpoints and API payloads", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), ...options });
    return {
      status: 200, ok: true, headers: { get: () => "application/json" },
      json: async () => requests.length === 1 ? [] : {},
    };
  };
  try {
    const payload = { internal_name: "ADMIN", external_name: "Administración", display_order: 1, application_id: "app" };
    await menusService.getAll();
    await menusService.getById("menu/id");
    await menusService.create(payload);
    await menusService.update("menu/id", { external_name: "Nuevo nombre" });
    await menusService.updateStatus("menu/id", false);
    await menusService.updateStatus("menu/id", true);
    assert.ok(requests[0].url.endsWith("/navigation/menus?includeInactive=true"));
    assert.ok(requests[1].url.endsWith("/navigation/menus/menu%2Fid"));
    assert.equal(requests[2].method, "POST");
    assert.deepEqual(JSON.parse(requests[2].body), payload);
    assert.equal(requests[3].method, "PATCH");
    assert.deepEqual(JSON.parse(requests[3].body), { external_name: "Nuevo nombre" });
    assert.ok(requests[4].url.endsWith("/navigation/menus/menu%2Fid/status"));
    assert.deepEqual(JSON.parse(requests[4].body), { active: false });
    assert.deepEqual(JSON.parse(requests[5].body), { active: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
