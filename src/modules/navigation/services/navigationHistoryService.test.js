import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

globalThis.__auditRequests = [];
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "audit-service-test",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient")) return "\0audit-api";
      },
      load(id) {
        if (id === "\0audit-api")
          return "export function apiRequest(path, options) { globalThis.__auditRequests.push({path, options}); return Promise.resolve(globalThis.__auditResponse?.(path) ?? {}); }";
      },
    },
  ],
});
after(async () => {
  delete globalThis.__auditRequests;
  delete globalThis.__auditResponse;
  await server.close();
});

test("applies user and UTC date filters on every page and preserves events without an application", async () => {
  const { loadNavigationHistory } = await server.ssrLoadModule(
    "/src/modules/navigation/services/navigationHistoryService.js",
  );
  const { toUtcDayRange } = await server.ssrLoadModule(
    "/src/shared/utils/dateRange.js",
  );
  globalThis.__auditRequests.length = 0;
  globalThis.__auditResponse = (path) => {
    const page = Number(new URLSearchParams(path.split("?")[1]).get("page"));
    return {
      page,
      limit: 100,
      total: 101,
      items: Array.from({ length: page === 1 ? 100 : 1 }, (_, index) => ({
        id: (page - 1) * 100 + index + 1,
        action: "UPDATE",
        success: true,
        applicationId: null,
      })),
    };
  };
  const filters = {
    user_id: "user-123",
    ...toUtcDayRange({ startDate: "2026-12-01", endDate: "2026-12-31" }),
  };
  const result = await loadNavigationHistory(
    filters,
    new AbortController().signal,
  );
  assert.equal(result.records.length, 101);
  assert.equal(result.records[0].applicationId, null);
  assert.equal(result.incomplete, false);
  assert.equal(globalThis.__auditRequests.length, 2);
  for (const [index, request] of globalThis.__auditRequests.entries()) {
    const params = new URLSearchParams(request.path.split("?")[1]);
    assert.equal(params.get("page"), String(index + 1));
    assert.equal(params.get("user_id"), "user-123");
    assert.equal(params.get("startDate"), "2026-12-01T06:00:00.000Z");
    assert.equal(params.get("endDate"), "2027-01-01T06:00:00.000Z");
  }
  delete globalThis.__auditResponse;
});

test("uses only documented history parameters and forwards cancellation", async () => {
  globalThis.__auditRequests.length = 0;
  const { getNavigationHistory } = await server.ssrLoadModule(
    "/src/modules/navigation/services/navigationHistoryService.js",
  );
  const controller = new AbortController();
  await getNavigationHistory(
    {
      page: 2,
      limit: 50,
      action: "SIMULATE_USER_MENU",
      user_id: "user-123",
      startDate: "2026-12-01T06:00:00.000Z",
      endDate: "2027-01-01T06:00:00.000Z",
      unsupported: "ignored",
    },
    controller.signal,
  );
  const [path, query] = globalThis.__auditRequests[0].path.split("?");
  assert.equal(path, "/navigation/history");
  assert.deepEqual(Object.fromEntries(new URLSearchParams(query)), {
    page: "2",
    limit: "50",
    action: "SIMULATE_USER_MENU",
    user_id: "user-123",
    startDate: "2026-12-01T06:00:00.000Z",
    endDate: "2027-01-01T06:00:00.000Z",
  });
  assert.equal(globalThis.__auditRequests[0].options.signal, controller.signal);
  await getNavigationHistory({ page: 1, limit: 20 }, controller.signal);
  assert.equal(
    globalThis.__auditRequests[1].path,
    "/navigation/history?page=1&limit=20",
  );
});
