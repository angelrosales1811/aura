import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [{
    name: "test-users",
    enforce: "pre",
    resolveId(source, importer) {
      if (source.endsWith("/Snackbar")) return "\0users-test-snackbar";
      if (source.endsWith("/authStore")) return "\0users-test-auth";
      if (source.endsWith("/useCatalogCrud") && importer?.includes("CatalogPage.jsx")) {
        return "\0users-test-crud";
      }
    },
    load(id) {
      if (id === "\0users-test-snackbar") {
        return "export const useSnackbar = () => ({ error() {}, success() {}, info() {} });";
      }
      if (id === "\0users-test-auth") {
        return `export const useAuthStore = (selector) => selector({ user: globalThis.__usersTestProfile });
          useAuthStore.getState = () => ({ token: null, refreshToken: null });`;
      }
      if (id === "\0users-test-crud") {
        return `export default function useCatalogCrud() {
          return { records: globalThis.__usersTestRecords, loading: false, saving: false,
            error: "", refresh() {}, getById() {}, update() {}, updateStatus() {} };
        }`;
      }
    },
  }],
});
after(() => server.close());

const { default: CatalogPage } = await server.ssrLoadModule(
  "/src/modules/administration/components/CatalogPage.jsx",
);
const {
  default: CatalogModal,
  buildCatalogPayload,
} = await server.ssrLoadModule(
  "/src/shared/components/CatalogModal.jsx",
);
const { default: StatusConfirmModal } = await server.ssrLoadModule(
  "/src/shared/components/StatusConfirmModal.jsx",
);
const { usersService } = await server.ssrLoadModule(
  "/src/modules/administration/services/catalogServices.js",
);
const { CATALOG_SCHEMAS, validateCatalogPayload } = await server.ssrLoadModule(
  "/src/modules/administration/config/catalogSchemas.js",
);
const { formatPersonName, sanitizePersonName } = await server.ssrLoadModule(
  "/src/shared/utils/personName.js",
);

test("users table respects IAM, hides creation and protects the current account", () => {
  globalThis.__usersTestRecords = [
    { id: "self", email: "self@example.com", full_name: "Usuario Actual", active: true },
    { id: "other", email: "other@example.com", full_name: "Otro Usuario", active: true },
    { id: "inactive", email: "inactive@example.com", full_name: "Usuario Inactivo", active: false },
  ];
  try {
    for (const [permission, canEdit, canStatus] of [
      ["444", false, false], ["644", true, false], ["777", true, true],
    ]) {
      globalThis.__usersTestProfile = { id: "self", permissions: { iam: { resource_iam_users: [permission] } } };
      const html = renderToStaticMarkup(React.createElement(CatalogPage, { catalogType: "users" }));
      assert.match(html, /CORREO ELECTRÓNICO/);
      assert.match(html, /NOMBRE COMPLETO/);
      assert.match(html, /self@example.com/);
      assert.match(html, /title="Consultar"/);
      assert.doesNotMatch(html, /Seleccione una aplicación|Nuevo Usuario|NOMBRE INTERNO/);
      assert.equal(html.includes('title="Editar"'), canEdit);
      assert.equal(html.includes('title="Reactivar"'), canStatus);
      if (canStatus) {
        assert.match(html, /title="No puedes desactivar tu propia cuenta" disabled/);
        assert.match(html, /title="Desactivar"/);
      }
    }
    globalThis.__usersTestProfile = { permissions: { iam: { resource_iam_users: ["777"] } } };
    const html = renderToStaticMarkup(React.createElement(CatalogPage, { catalogType: "users" }));
    assert.match(html, /title="No se puede verificar la cuenta actual" disabled/);
  } finally {
    delete globalThis.__usersTestRecords;
    delete globalThis.__usersTestProfile;
  }
});

test("edit requires both name parts and displays the current full name without splitting it", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogModal, {
    isOpen: true, mode: "edit", catalogType: "users",
    record: { id: "one", full_name: "Nombre Completo", firstName: "No usar" },
    onClose() {}, onSubmit() {}, getById() {},
  }));
  assert.match(html, /Nombre Completo Actual/);
  assert.match(html, /value="Nombre Completo"/);
  assert.doesNotMatch(html, /No usar/);
  assert.match(html, /Guardar cambios/);
  assert.deepEqual(Object.keys(validateCatalogPayload("users", { firstName: "Nombre" }, "edit")), ["lastName"]);
  assert.ok(validateCatalogPayload("users", { firstName: "x".repeat(101), lastName: "Apellido" }, "edit").firstName);
  assert.deepEqual(validateCatalogPayload("users", { firstName: "Nombre", lastName: "Apellido" }, "edit"), {});
});

test("user edit shows a disabled current name on its own row", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogModal, {
    isOpen: true,
    mode: "edit",
    catalogType: "users",
    record: { id: "one", full_name: "Nombre Completo" },
    onClose() {},
    onSubmit() {},
    getById() {},
  }));
  const currentNameIndex = html.indexOf("Nombre Completo Actual");
  const firstNameIndex = html.indexOf(">Nombre</label>");
  const lastNameIndex = html.indexOf(">Apellidos</label>");
  assert.ok(currentNameIndex >= 0 && currentNameIndex < firstNameIndex);
  assert.ok(firstNameIndex < lastNameIndex);
  assert.match(html, /class="form-group catalog-form__context-field"/);
  assert.match(html, /<input disabled="" value="Nombre Completo"/);
});

test("user names allow only letters, numbers and spaces, then capitalize each word for the API", () => {
  assert.equal(sanitizePersonName("  j0sé @lopez! "), "  j0sé lopez ");
  assert.equal(formatPersonName("  j0sé   lÓpez  "), "J0sé López");
  const payload = buildCatalogPayload(
    CATALOG_SCHEMAS.users,
    { firstName: "j0sé", lastName: "lÓpez ruiz" },
    "edit",
    { id: "one" },
  );
  assert.deepEqual(payload, { firstName: "J0sé", lastName: "López Ruiz" });
});

test("user detail keeps the requested row order, initials, roles and email navigation", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(CatalogModal, {
        isOpen: true,
        mode: "view",
        catalogType: "users",
        record: {
          id: "user-1",
          auth_user_id: "auth-1",
          email: "ana@example.test",
          full_name: "Ana Ruiz",
          avatar_url: null,
          roles: [
            { role_name: "Administradora", active: true },
            { role_name: "Auditora", active: true },
            { role_name: "Inactivo", active: false },
          ],
        },
        onClose() {},
      }),
    ),
  );
  const firstRow = html.indexOf(
    'class="catalog-view-grid__row catalog-user-profile__row" style="--catalog-row-columns:3"',
  );
  const secondRow = html.indexOf(
    'class="catalog-view-grid__row catalog-user-profile__row" style="--catalog-row-columns:2"',
  );
  assert.ok(firstRow >= 0 && firstRow < secondRow);
  assert.match(html, /Auth User Id/);
  assert.match(html, /Correo Electrónico/);
  assert.match(html, /Nombre Completo/);
  assert.match(html, /Avatar Url/);
  assert.match(html, /Roles/);
  assert.match(html, />AR<\/span>/);
  assert.match(html, /Administradora - Auditora/);
  assert.doesNotMatch(html, />Inactivo</);
  assert.match(
    html,
    /href="\/usuarios\/roles_usuario\?email=ana%40example\.test"/,
  );
});

test("user detail displays the avatar image when its URL is available", () => {
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(CatalogModal, {
        isOpen: true,
        mode: "view",
        catalogType: "users",
        record: {
          id: "user-2",
          email: "luis@example.test",
          full_name: "Luis Ruiz",
          avatar_url: "https://example.test/luis.png",
          roles: [],
        },
        onClose() {},
      }),
    ),
  );
  assert.match(html, /src="https:\/\/example\.test\/luis\.png"/);
  assert.doesNotMatch(html, />LR<\/span>/);
});

test("deactivation confirmation identifies the user and warns about sessions", () => {
  const html = renderToStaticMarkup(React.createElement(StatusConfirmModal, {
    isOpen: true, record: { id: "one", email: "user@example.com", active: true },
    label: "Usuario", deactivationWarning: "Se revocarán sus sesiones activas.",
    onClose() {}, onConfirm() {},
  }));
  assert.match(html, /user@example.com/);
  assert.match(html, /Se revocarán sus sesiones activas/);
});

test("users service lists all users and sends the documented update and status payloads", async () => {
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
    await usersService.getAll();
    await usersService.getById("user/id");
    await usersService.update("user/id", { firstName: "Nombre", lastName: "Apellido" });
    await usersService.updateStatus("user/id", false);
    await usersService.updateStatus("user/id", true);
    assert.ok(requests[0].url.endsWith("/users?includeInactive=true"));
    assert.ok(requests[1].url.endsWith("/users/user%2Fid"));
    assert.equal(requests[2].method, "PATCH");
    assert.deepEqual(JSON.parse(requests[2].body), { firstName: "Nombre", lastName: "Apellido" });
    assert.ok(requests[3].url.endsWith("/users/user%2Fid/status"));
    assert.deepEqual(JSON.parse(requests[3].body), { status: false });
    assert.deepEqual(JSON.parse(requests[4].body), { status: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
