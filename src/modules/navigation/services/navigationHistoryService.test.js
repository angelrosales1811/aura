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
          return "export function apiRequest(path, options) { globalThis.__auditRequests.push({path, options}); return Promise.resolve({}); }";
      },
    },
  ],
});
after(async () => {
  delete globalThis.__auditRequests;
  await server.close();
});

test("uses only documented history parameters and forwards cancellation", async () => {
  const { getNavigationHistory } = await server.ssrLoadModule(
    "/src/modules/navigation/services/navigationHistoryService.js",
  );
  const controller = new AbortController();
  await getNavigationHistory(
    {
      page: 2,
      limit: 50,
      action: "SIMULATE_USER_MENU",
      unsupported: "ignored",
    },
    controller.signal,
  );
  assert.equal(
    globalThis.__auditRequests[0].path,
    "/navigation/history?page=2&limit=50&action=SIMULATE_USER_MENU",
  );
  assert.equal(globalThis.__auditRequests[0].options.signal, controller.signal);
});
