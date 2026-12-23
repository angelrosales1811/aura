import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

globalThis.__monitoringRequests = [];
globalThis.__monitoringResponse = () => ({ items: [] });

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "monitoring-service-test",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient")) return "\0monitoring-api";
      },
      load(id) {
        if (id === "\0monitoring-api") {
          return `export function apiRequest(path, options) {
            globalThis.__monitoringRequests.push({ path, options });
            return Promise.resolve(globalThis.__monitoringResponse(path));
          }
          export function normalizeCollection(data) { return data; }`;
        }
      },
    },
  ],
});

after(async () => {
  delete globalThis.__monitoringRequests;
  delete globalThis.__monitoringResponse;
  await server.close();
});

test("carga los cinco recursos con aplication solo para diagnósticos y límites documentados", async () => {
  const { loadMonitoringDashboard } = await server.ssrLoadModule(
    "/src/modules/monitoring/services/monitoringService.js",
  );
  globalThis.__monitoringRequests.length = 0;
  globalThis.__monitoringResponse = (path) => {
    if (path.startsWith("/monitoring/users/top"))
      return { total: 2, items: [] };
    if (path.startsWith("/monitoring/diagnostics/summary")) {
      return {
        critical: 0,
        warnings: 0,
        info: 0,
        healthy: 1,
        evaluatedChecks: 1,
        totalIssues: 0,
        categories: [],
        topIssues: [],
      };
    }
    return path.startsWith("/monitoring/diagnostics/issues")
      ? { total: 0, items: [] }
      : { items: [] };
  };

  const controller = new AbortController();
  await loadMonitoringDashboard({}, controller.signal);

  assert.equal(globalThis.__monitoringRequests.length, 5);
  const requests = Object.fromEntries(
    globalThis.__monitoringRequests.map(({ path, options }) => {
      const [pathname, query = ""] = path.split("?");
      return [
        pathname,
        { params: Object.fromEntries(new URLSearchParams(query)), options },
      ];
    }),
  );

  assert.deepEqual(requests["/monitoring/users/top"].params, {
    page: "1",
    limit: "3",
  });
  assert.deepEqual(requests["/monitoring/catalogs/top-used"].params, {
    limit: "10",
  });
  assert.deepEqual(requests["/monitoring/applications/top-used"].params, {
    limit: "10",
  });
  assert.deepEqual(requests["/monitoring/diagnostics/summary"].params, {
    aplication: "30aa6643-de90-4dee-845c-687a31dc781f",
  });
  assert.deepEqual(requests["/monitoring/diagnostics/issues"].params, {
    aplication: "30aa6643-de90-4dee-845c-687a31dc781f",
    page: "1",
    limit: "25",
  });
  assert.ok(
    globalThis.__monitoringRequests.every(
      ({ options }) => options.signal === controller.signal,
    ),
  );
});

test("envía filtros de fechas a los rankings y no a los diagnósticos", async () => {
  const { loadMonitoringDashboard } = await server.ssrLoadModule(
    "/src/modules/monitoring/services/monitoringService.js",
  );
  globalThis.__monitoringRequests.length = 0;
  globalThis.__monitoringResponse = (path) =>
    path.startsWith("/monitoring/users/top")
      ? { total: 0, items: [] }
      : {
          critical: 0,
          warnings: 0,
          info: 0,
          healthy: 0,
          evaluatedChecks: 0,
          totalIssues: 0,
          categories: [],
          topIssues: [],
          total: 0,
          items: [],
        };

  const { toUtcDayRange } = await server.ssrLoadModule(
    "/src/shared/utils/dateRange.js",
  );
  await loadMonitoringDashboard(
    toUtcDayRange({
      startDate: "2026-12-22",
      endDate: "2026-12-22",
    }),
  );

  const requests = globalThis.__monitoringRequests.map(({ path }) => {
    const [pathname, query = ""] = path.split("?");
    return { pathname, params: Object.fromEntries(new URLSearchParams(query)) };
  });
  const activityRequests = requests.filter(
    ({ pathname }) => !pathname.includes("/diagnostics/"),
  );
  const diagnosticRequests = requests.filter(({ pathname }) =>
    pathname.includes("/diagnostics/"),
  );

  assert.equal(activityRequests.length, 3);
  assert.ok(
    activityRequests.every(
      ({ params }) =>
        params.startDate === "2026-12-22T06:00:00.000Z" &&
        params.endDate === "2026-12-23T06:00:00.000Z",
    ),
  );
  assert.ok(
    diagnosticRequests.every(
      ({ params }) => !("startDate" in params) && !("endDate" in params),
    ),
  );
});

test("rechaza respuestas que no respetan las colecciones esperadas", async () => {
  const { loadMonitoringDashboard } = await server.ssrLoadModule(
    "/src/modules/monitoring/services/monitoringService.js",
  );
  globalThis.__monitoringResponse = (path) => {
    if (path.startsWith("/monitoring/users/top"))
      return { total: 0, items: [] };
    if (path.startsWith("/monitoring/catalogs/top-used"))
      return { items: null };
    if (path.startsWith("/monitoring/diagnostics/summary")) {
      return {
        critical: 0,
        warnings: 0,
        info: 0,
        healthy: 0,
        evaluatedChecks: 0,
        totalIssues: 0,
        categories: [],
        topIssues: [],
      };
    }
    if (path.startsWith("/monitoring/diagnostics/issues"))
      return { total: 0, items: [] };
    return { items: [] };
  };

  await assert.rejects(
    loadMonitoringDashboard(),
    /no contiene una lista válida/,
  );
});

test("consulta nombres por entidad sin duplicar solicitudes y conserva fallos parciales", async () => {
  const { loadIssueEntityNames } = await server.ssrLoadModule(
    "/src/modules/monitoring/services/monitoringService.js",
  );
  globalThis.__monitoringRequests.length = 0;
  globalThis.__monitoringResponse = (path) => {
    if (path === "/navigation/menus/menu-1")
      return { external_name: "Administración" };
    if (path === "/roles/role-1")
      return Promise.reject(new Error("Sin acceso"));
    if (path === "/applications/app-1") return { name: "Sistema principal" };
    if (path === "/users/user-1")
      return { full_name: "Ana Pérez", email: "privado@example.com" };
    if (path === "/modules/module-1") return { internal_name: "NO_MOSTRAR" };
    if (path === "/resources/resource-1") return { external_name: "Consultas" };
    if (path === "/permissions/permission-1")
      return { externalName: "Lectura" };
    if (path === "/navigation/menu-items/item-1")
      return { external_name: "Inicio" };
    throw new Error(`Solicitud inesperada: ${path}`);
  };
  const controller = new AbortController();
  const names = await loadIssueEntityNames(
    [
      { entityType: "MENU", entityId: "menu-1" },
      { entityType: "MENU", entityId: "menu-1" },
      { entityType: "ROLE", entityId: "role-1" },
      { entityType: "APPLICATION", entityId: "app-1" },
      { entityType: "USER", entityId: "user-1" },
      { entityType: "MODULE", entityId: "module-1" },
      { entityType: "RESOURCE", entityId: "resource-1" },
      { entityType: "PERMISSION", entityId: "permission-1" },
      { entityType: "MENU_ITEM", entityId: "item-1" },
      { entityType: "UNKNOWN", entityId: "unknown-1" },
      { entityType: "MENU", entityId: null },
    ],
    controller.signal,
  );

  assert.equal(globalThis.__monitoringRequests.length, 8);
  assert.ok(
    globalThis.__monitoringRequests.every(
      ({ options }) => options.signal === controller.signal,
    ),
  );
  assert.deepEqual(names["MENU:menu-1"], { name: "Administración" });
  assert.deepEqual(names["ROLE:role-1"], { error: true });
  assert.deepEqual(names["APPLICATION:app-1"], { name: "Sistema principal" });
  assert.deepEqual(names["USER:user-1"], { name: "Ana Pérez" });
  assert.deepEqual(names["MODULE:module-1"], { name: "" });
  assert.deepEqual(names["RESOURCE:resource-1"], { name: "Consultas" });
  assert.deepEqual(names["PERMISSION:permission-1"], { name: "Lectura" });
  assert.deepEqual(names["MENU_ITEM:item-1"], { name: "Inicio" });
  assert.equal(names["UNKNOWN:unknown-1"], undefined);
});
