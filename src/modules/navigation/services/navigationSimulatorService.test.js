import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const requests = [];
const roleRequests = [];
globalThis.__navigationSimulatorRequests = requests;
globalThis.__navigationSimulatorRoleRequests = roleRequests;

const serviceServer = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-navigation-simulator-service",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient")) return "\0navigation-simulator-api";
        if (source.endsWith("/catalogServices")) {
          return "\0navigation-simulator-catalog";
        }
      },
      load(id) {
        if (id === "\0navigation-simulator-api") {
          return `export function apiRequest(path) {
            globalThis.__navigationSimulatorRequests.push(path);
            return new Promise((resolve) => setTimeout(() => resolve([
              { id: "menu-1", applicationId: "app-1", items: [] }
            ]), 15));
          }`;
        }
        if (id === "\0navigation-simulator-catalog") {
          return `export function getRolesForApplication(applicationId) {
            globalThis.__navigationSimulatorRoleRequests.push(applicationId);
            return Promise.resolve([
              { id: "role-1", applicationId },
              { id: "role-other", applicationId: "other-app" }
            ]);
          }`;
        }
      },
    },
  ],
});

after(async () => {
  delete globalThis.__navigationSimulatorRequests;
  delete globalThis.__navigationSimulatorRoleRequests;
  await serviceServer.close();
});

test("calls the encoded user and role menu endpoints and deduplicates concurrent requests", async () => {
  const { navigationSimulatorService } = await serviceServer.ssrLoadModule(
    "/src/modules/navigation/services/navigationSimulatorService.js",
  );
  const first = navigationSimulatorService.getNavigationByUser("user/id");
  const concurrent = navigationSimulatorService.getNavigationByUser("user/id");

  assert.equal(first, concurrent);
  assert.deepEqual(await first, [
    { id: "menu-1", applicationId: "app-1", items: [] },
  ]);
  await navigationSimulatorService.getNavigationByRole("role/id");

  assert.deepEqual(requests, [
    "/navigation/user/user%2Fid/menu",
    "/navigation/role/role%2Fid/menu",
  ]);
});

test("requires entity IDs and restricts role results to the selected application", async () => {
  const { navigationSimulatorService } = await serviceServer.ssrLoadModule(
    "/src/modules/navigation/services/navigationSimulatorService.js",
  );

  assert.throws(
    () => navigationSimulatorService.getNavigationByUser(""),
    /usuario válido/,
  );
  assert.throws(
    () => navigationSimulatorService.getNavigationByRole(" "),
    /rol válido/,
  );
  const roleRequest =
    navigationSimulatorService.getRolesForApplication("app-1");
  const concurrentRoleRequest =
    navigationSimulatorService.getRolesForApplication("app-1");
  assert.equal(roleRequest, concurrentRoleRequest);
  const roles = await roleRequest;

  assert.deepEqual(roleRequests, ["app-1"]);
  assert.deepEqual(roles, [{ id: "role-1", applicationId: "app-1" }]);
});
