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
const { default: CatalogModal } = await server.ssrLoadModule(
  "/src/shared/components/CatalogModal.jsx",
);
const { default: DateRangeFilter } = await server.ssrLoadModule(
  "/src/shared/components/DateRangeFilter.jsx",
);
const { default: DateRangePresets } = await server.ssrLoadModule(
  "/src/shared/components/DateRangePresets.jsx",
);
const { Ban } = await import("lucide-react");
const { recentDateRange, validateDateRange } = await server.ssrLoadModule(
  "/src/shared/utils/dateRange.js",
);
const { formatDuration } = await server.ssrLoadModule(
  "/src/shared/utils/formatDuration.js",
);
const { sortCatalogRows } = await server.ssrLoadModule(
  "/src/shared/utils/catalogSorting.js",
);
const { getDefaultTableColumnConfig } = await server.ssrLoadModule(
  "/src/shared/config/defaultTableColumns.config.js",
);
const { normalizeTableColumns } = await server.ssrLoadModule(
  "/src/shared/utils/normalizeTableColumns.js",
);
const { login, googleCallback } = await server.ssrLoadModule(
  "/src/modules/auth/authService.js",
);

test("session detail uses the table data and renders the requested three-row layout", () => {
  const html = renderToStaticMarkup(
    React.createElement(CatalogModal, {
      isOpen: true,
      mode: "view",
      catalogType: "sessions",
      resolveIdentifiers: false,
      record: {
        id: "session-1",
        user_id: "user-1",
        user: { full_name: "Ana Roma", email: "ana@example.test" },
        user_email: "ana@example.test",
        application_id: "application-1",
        login_at: "2026-12-18T17:00:00Z",
        logout_at: "2026-12-18T18:00:00Z",
        duration: 90062000,
        user_agent: "Browser",
        ip: "127.0.0.1",
        active: false,
      },
      onClose() {},
    }),
  );
  const row3 = html.indexOf(
    'class="catalog-view-grid__row" style="--catalog-row-columns:3"',
  );
  const secondRow3 = html.indexOf(
    'class="catalog-view-grid__row" style="--catalog-row-columns:3"',
    row3 + 1,
  );
  const row2 = html.indexOf(
    'class="catalog-view-grid__row" style="--catalog-row-columns:2"',
  );
  assert.ok(row3 >= 0 && row3 < secondRow3 && secondRow3 < row2);
  const labels = [...html.matchAll(/<span class="catalog-view-label">([^<]+)<\/span>/g)]
    .map(([, label]) => label);
  assert.deepEqual(labels, [
    "Usuario",
    "Correo",
    "Aplicación",
    "Inicio",
    "Cierre",
    "Duración",
    "Plataforma",
    "IP",
  ]);
  assert.match(html, /ana@example\.test/);
  assert.match(html, /title="user-1">Ana Roma/);
  assert.match(html, /01 01:01:02/);
  assert.match(html, /title="user-1"/);
  assert.match(html, /title="application-1"/);
  assert.match(html, /title="Copiar ID de usuario"/);
  assert.match(html, /title="Copiar nombre de usuario"/);
  assert.match(html, /title="Copiar ID de aplicación"/);
});

test("authentication sends this client's application code in both login flows", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), body: JSON.parse(options.body) });
    return { ok: true, json: async () => ({}) };
  };
  try {
    await login({ email: "user@example.test", password: "password", applicationCode: "other" });
    await googleCallback("oauth-token");
    assert.ok(requests[0].url.endsWith("/auth/login"));
    assert.equal(requests[0].body.applicationCode, "app_aim");
    assert.ok(requests[1].url.endsWith("/auth/google/callback"));
    assert.deepEqual(requests[1].body, { accessToken: "oauth-token", applicationCode: "app_aim" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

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
    assert.match(html, /Seleccione una aplicación/);
    assert.match(html, />TODAS</);
    assert.doesNotMatch(html, /Fecha inicio|Fecha fin|Enviar consulta|Limpiar filtros|1 semana|1 mes|Columnas visibles|Catalogo de sessions/);
  } finally {
    delete globalThis.__sessionsProfile;
  }
});

test("date controls preserve empty initial dates and the current-day limit", () => {
  const html = renderToStaticMarkup(React.createElement(DateRangeFilter, {
    startDate: "", endDate: "", onChange() {},
  }));
  assert.match(html, /Fecha inicio/);
  assert.match(html, /Fecha fin/);
  assert.equal((html.match(/type="date"/g) ?? []).length, 2);
  assert.match(html, /type="date"[^>]*max="\d{4}-\d{2}-\d{2}"[^>]*value=""/);
});

test("quick date controls pass their inclusive ranges to the selection handler", () => {
  const selected = [];
  const controls = DateRangePresets({ onSelect: (range) => selected.push(range) });
  const buttons = controls.props.children;
  assert.deepEqual(buttons.map((button) => button.props.children), ["Hoy", "1 semana", "1 mes"]);
  for (const button of buttons) button.props.onClick();
  assert.deepEqual(selected, [recentDateRange(1), recentDateRange(7), recentDateRange(30)]);
  const sessionControls = DateRangePresets({ onSelect() {}, excludedDays: [30] });
  assert.deepEqual(
    sessionControls.props.children.map((button) => button.props.children),
    ["Hoy", "1 semana"],
  );
});

test("table can defer its controls and results while retaining the filter panel", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogTable, {
    catalogType: "sessions",
    data: [{ id: "session", user_email: "test@example.com" }],
    controlsBefore: React.createElement("span", null, "Filtro inicial"),
    showResults: false,
  }));
  assert.match(html, /Filtro inicial/);
  assert.doesNotMatch(html, /Columnas visibles|test@example.com|registro\(s\)/);
});

test("session columns follow the requested order and hide unspecified fields", () => {
  const html = renderToStaticMarkup(React.createElement(CatalogTable, {
    catalogType: "sessions",
    data: [{
      id: "session", user_id: "user", application_id: "application", user_email: "test@example.com",
      login_at: "2026-01-01T00:00:00Z", logout_at: null,
      duration: 90061000, user_agent: "browser", active: true, ip: "127.0.0.1",
      unwanted_field: "must-not-appear",
    }],
    onView() {}, onRefresh() {}, canEdit: false, canStatus: false,
  }));
  const header = html.match(/<thead>([\s\S]*?)<\/thead>/)[1];
  const headings = [...header.matchAll(/<th[^>]*>[\s\S]*?<button[^>]*>([^<]+)/g)].map((match) => match[1]);
  assert.deepEqual(headings, ["EMAIL", "INICIO", "CIERRE", "DURACIÓN", "PLATAFORMA", "ESTADO", "IP"]);
  assert.match(html, /01 01:01:01/);
  assert.doesNotMatch(html, /must-not-appear|UNWANTED FIELD|ID USUARIO/);
  const config = getDefaultTableColumnConfig("sessions");
  const columns = normalizeTableColumns([Object.fromEntries(config.allowedColumns.map((key) => [key, null]))], config);
  assert.deepEqual(columns.map((column) => column.key), config.allowedColumns);
  assert.deepEqual(columns.filter((column) => !column.defaultVisible).map((column) => column.key), ["id", "user_id", "application_id"]);
});

test("date ranges reject invalid, inverted, and future start dates", () => {
  const today = new Date("2026-12-17T12:00:00Z");
  assert.equal(validateDateRange({ startDate: "", endDate: "" }, today), "");
  assert.equal(validateDateRange({ startDate: "2026-12-17", endDate: "2026-12-31" }, today), "");
  assert.match(validateDateRange({ startDate: "2026-12-18" }, today), /día actual/);
  assert.match(validateDateRange({ startDate: "2026-12-16", endDate: "2026-12-15" }, today), /posterior/);
  assert.match(validateDateRange({ startDate: "2026-02-30" }, today), /válidas/);
});

test("session duration uses logout or request time and sorts numerically", async () => {
  const originalFetch = globalThis.fetch;
  const originalNow = Date.now;
  Date.now = () => Date.parse("2026-12-17T12:00:00Z");
  globalThis.fetch = async () => ({
    status: 200, ok: true, headers: { get: () => "application/json" },
    json: async () => [
      { id: "closed", login_at: "2026-12-15T10:00:00Z", logout_at: "2026-12-16T11:01:02Z" },
      { id: "open", login_at: "2026-12-17T11:59:30Z", logout_at: null },
      { id: "invalid", login_at: "bad", logout_at: null },
      { id: "reversed", login_at: "2026-12-17T12:00:00Z", logout_at: "2026-12-17T11:00:00Z" },
      { id: "missing", login_at: "2026-12-17T11:00:00Z" },
    ],
  });
  try {
    const rows = await sessionServices.getAll();
    assert.equal(formatDuration(rows[0].duration), "01 01:01:02");
    assert.equal(formatDuration(rows[1].duration), "00 00:00:30");
    assert.deepEqual(rows.slice(2).map((row) => row.duration), [null, null, null]);
    assert.equal(formatDuration(100 * 86400000), "100 00:00:00");
    assert.deepEqual(sortCatalogRows(rows.slice(0, 2), [{ column: "duration", direction: "asc" }]).map((row) => row.id), ["open", "closed"]);
  } finally {
    Date.now = originalNow;
    globalThis.fetch = originalFetch;
  }
});

test("date filters are passed to every supported session endpoint as UTC instants", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    const stats = String(url).includes("/stats");
    return {
      status: 200, ok: true, headers: { get: () => "application/json" },
      json: async () => stats ? { total: 0, active: 0, inactive: 0 } : [],
    };
  };
  try {
    const dates = { startDate: "2020-12-16", endDate: "2020-12-31" };
    for (const load of [sessionServices.getAll, sessionServices.getActive, sessionServices.getMine, sessionServices.getStats]) {
      await load(dates);
    }
    assert.deepEqual(requests.map((url) => new URL(url).pathname.split("/").slice(-2).join("/")), [
      "v1/sessions", "sessions/active", "sessions/me", "sessions/stats",
    ]);
    for (const url of requests) {
      const params = new URL(url).searchParams;
      assert.equal(params.get("startDate"), "2020-12-16T06:00:00.000Z");
      assert.equal(params.get("endDate"), "2021-01-01T06:00:00.000Z");
      assert.equal(params.has("startAt"), false);
      assert.equal(params.has("endBefore"), false);
    }
    await sessionServices.getAll({ endDate: "2020-12-31" });
    assert.equal(new URL(requests[4]).searchParams.get("endDate"), "2021-01-01T06:00:00.000Z");
    assert.throws(() => sessionServices.getAll({ startDate: "2026-02-30" }), /válidas/);
    assert.equal(requests.length, 5);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("all session endpoints send optional application and user filters", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(new URL(url));
    const stats = String(url).includes("/stats");
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => (stats ? { total: 0, active: 0, inactive: 0 } : []),
    };
  };
  try {
    for (const load of [
      sessionServices.getAll,
      sessionServices.getActive,
      sessionServices.getMine,
      sessionServices.getStats,
    ]) {
      for (const filters of [
        {},
        { application_id: "app-id" },
        { user_id: "user-id" },
        {
          application_id: "app-id",
          user_id: "user-id",
          startDate: "2020-12-16",
          endDate: "2020-12-31",
        },
      ]) {
        await load(filters);
        const params = requests.at(-1).searchParams;
        assert.equal(params.get("application_id"), filters.application_id ?? null);
        assert.equal(params.get("user_id"), filters.user_id ?? null);
        assert.equal(
          params.get("startDate"),
          filters.startDate ? "2020-12-16T06:00:00.000Z" : null,
        );
        assert.equal(
          params.get("endDate"),
          filters.endDate ? "2021-01-01T06:00:00.000Z" : null,
        );
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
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
