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
    name: "test-sessions",
    enforce: "pre",
    resolveId(source) {
      if (source.endsWith("/Snackbar")) return "\0sessions-test-snackbar";
      if (source.endsWith("/authStore")) return "\0sessions-test-auth";
    },
    load(id) {
      if (id === "\0sessions-test-snackbar") {
        return "export const useSnackbar = () => ({ error() {}, success() {}, info() {} });";
      }
      if (id === "\0sessions-test-auth") {
        return `export const useAuthStore = (selector) => selector({
          user: globalThis.__sessionsProfile, isAuthenticated: true
        });
        useAuthStore.getState = () => ({ token: null, refreshToken: null });`;
      }
    },
  }],
});
after(() => server.close());

const { sessionServices, getSessionRevokeDisabledReason } = await server.ssrLoadModule(
  "/src/modules/users/services/sessionServices.js",
);
const { getCatalogPermissions } = await server.ssrLoadModule(
  "/src/shared/utils/iamPermissions.js",
);
const { default: UserSessionsPage } = await server.ssrLoadModule(
  "/src/modules/users/pages/UserSessions.jsx",
);
const { default: CatalogTable } = await server.ssrLoadModule(
  "/src/shared/components/CatalogTable.jsx",
);
const { Ban } = await import("lucide-react");

test("session permissions are scoped to app_aim and never use user administration grants", () => {
  for (const [code, read, status] of [
    ["444", true, false], ["644", true, false], ["755", true, false],
    ["777", true, true], ["400", false, false], ["100", false, false],
  ]) {
    const profile = { permissions: { app_aim: { resource_iam_user_sessions: [code] } } };
    const result = getCatalogPermissions(profile, "sessions", "app_aim");
    assert.equal(result.read, read);
    assert.equal(result.status, status);
  }
  const profile = { permissions: {
    app_aim: { resource_iam_users: ["777"] },
    other_app: { resource_iam_user_sessions: ["777"] },
  } };
  assert.equal(getCatalogPermissions(profile, "sessions", "app_aim").read, false);
  assert.equal(getCatalogPermissions(profile, "sessions", "app_aim").status, false);
});

test("page exposes the four tabs and defaults to personal sessions without administrative access", () => {
  globalThis.__sessionsProfile = { id: "user", sessionId: "self", permissions: {} };
  try {
    const html = renderToStaticMarkup(React.createElement(UserSessionsPage));
    assert.match(html, /Todas las Sesiones/);
    assert.match(html, /Sesiones Activas/);
    assert.match(html, /Mis Sesiones/);
    assert.match(html, /Estadísticas/);
    assert.match(html, /aria-selected="true"[^>]*>Mis Sesiones/);
    assert.doesNotMatch(html, /Crear Sesión|Seleccione una aplicación/);
  } finally {
    delete globalThis.__sessionsProfile;
  }
});

test("revocation is disabled for the current or unidentified session and unavailable for inactive sessions", () => {
  assert.match(getSessionRevokeDisabledReason({ id: "ABC", active: true }, "abc"), /sesión actual/);
  assert.match(getSessionRevokeDisabledReason({ id: "other", active: true }, ""), /identificar/);
  assert.match(getSessionRevokeDisabledReason({ id: "other", active: false }, "self"), /no está activa/);
  assert.equal(getSessionRevokeDisabledReason({ id: "other", active: true }, "self"), "");

  const html = renderToStaticMarkup(React.createElement(CatalogTable, {
    catalogType: "sessions",
    data: [
      { id: "self", user_id: "user", login_at: "2026-01-01T00:00:00Z", active: true },
      { id: "other", user_id: "user", active: true },
      { id: "unknown", user_id: "user", active: null },
    ],
    onView() {}, onRefresh() {}, canEdit: false, canStatus: false,
    rowActions: [{
      label: "Revocar", icon: Ban, isVisible: (row) => row.active === true,
      disabledReason: (row) => getSessionRevokeDisabledReason(row, "self"), onClick() {},
    }],
  }));
  assert.match(html, /title="No puedes revocar tu sesión actual"[^>]*disabled/);
  assert.equal((html.match(/aria-label="Revocar"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /Editar|Reactivar|Crear Sesión/);
});

test("session endpoints use documented methods and reject invalid responses", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  let response = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), ...options });
    return { status: 200, ok: true, headers: { get: () => "application/json" }, json: async () => response };
  };
  try {
    await sessionServices.getAll();
    await sessionServices.getActive();
    await sessionServices.getMine();
    response = { total: 3, active: 1, inactive: 2 };
    assert.deepEqual(await sessionServices.getStats(), response);
    response = { id: "item" };
    await sessionServices.getById("item/id");
    response = { success: true };
    await sessionServices.revoke("item/id");
    assert.ok(requests[0].url.endsWith("/sessions"));
    assert.ok(requests[1].url.endsWith("/sessions/active"));
    assert.ok(requests[2].url.endsWith("/sessions/me"));
    assert.ok(requests[3].url.endsWith("/sessions/stats"));
    assert.ok(requests[4].url.endsWith("/sessions/item%2Fid"));
    assert.ok(requests[5].url.endsWith("/sessions/item%2Fid/revoke"));
    assert.equal(requests[5].method, "PATCH");
    assert.equal(requests[5].body, undefined);
    response = { unexpected: [] };
    await assert.rejects(sessionServices.getAll(), /listado de sesiones inválido/);
    await assert.rejects(sessionServices.getStats(), /estadísticas de sesiones inválidas/);
    await assert.rejects(sessionServices.revoke("item"), /no confirmó/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
