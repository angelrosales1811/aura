import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";
import {
  buildNavigationTree,
  buildNavigationTreeExport,
  formatNavigationTreeText,
  getNavigationMetrics,
  NavigationTreeContractError,
  normalizeNavigationTree,
} from "./navigationTreeModel.js";
import { filterTree, flattenTree } from "./treeModel.js";

const navigationRequests = [];
const serviceServer = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-navigation-tree-service",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient")) return "\0navigation-tree-test-api";
      },
      load(id) {
        if (id === "\0navigation-tree-test-api") {
          return `export async function apiRequest(path) {
          globalThis.__navigationTreeRequests.push(path);
          return { user: { id: "user-1" }, menus: [] };
        }`;
        }
      },
    },
  ],
});
globalThis.__navigationTreeRequests = navigationRequests;
after(async () => {
  delete globalThis.__navigationTreeRequests;
  await serviceServer.close();
});

const response = {
  user: {
    id: "user-1",
    email: "person@example.com",
    fullName: "Persona",
    token: "must-not-export",
  },
  menus: [
    {
      id: "menu-1",
      icon: "users",
      name: "Administración",
      applicationId: "app-a",
      secret: "omit",
      items: [
        {
          id: "item-shared",
          icon: "users-round",
          name: "Usuarios",
          route: "/users",
          secret: "omit",
        },
        { id: "item-no-route", name: "Sin ruta", route: "" },
      ],
    },
    {
      id: "menu-2",
      name: "Administración",
      applicationId: "app-a",
      items: [
        {
          id: "item-shared",
          name: "Usuarios",
          route: "/users",
        },
        { id: "item-detail", name: "Detalle", route: "/users/detail" },
      ],
    },
    {
      id: "menu-3",
      name: "Menú sin aplicación",
      items: [],
    },
  ],
};

test("groups menu instances by application and calculates occurrence and unique metrics", () => {
  const original = structuredClone(response);
  const model = normalizeNavigationTree(response, [
    { id: "app-a", name: "Administración IAM", secret: "omit" },
  ]);
  const metrics = getNavigationMetrics(model);

  assert.equal(model.applications.length, 2);
  assert.equal(model.applications[0].label, "Administración IAM");
  assert.equal(model.applications[1].entityId, null);
  assert.deepEqual(metrics, {
    applications: 1,
    unidentifiedApplicationGroups: 1,
    menus: 3,
    itemInstances: 4,
    uniqueItems: 3,
    distinctRoutes: 2,
    menusWithoutItems: 1,
    itemsWithoutRoute: 1,
  });
  assert.deepEqual(response, original);
});

test("keeps menu and item visual IDs contextual when entity IDs and names repeat", () => {
  const model = normalizeNavigationTree(response);
  const nodes = flattenTree(buildNavigationTree(model)).map(({ node }) => node);
  const menus = nodes.filter((node) => node.type === "menu");
  const sharedItems = nodes.filter(
    (node) => node.type === "item" && node.entityId === "item-shared",
  );
  const allIds = nodes.map((node) => node.id);

  assert.equal(menus[0].label, menus[1].label);
  assert.equal(model.applications[0].label, "app-a");
  assert.notEqual(menus[0].id, menus[1].id);
  assert.equal(sharedItems.length, 2);
  assert.notEqual(sharedItems[0].id, sharedItems[1].id);
  assert.equal(new Set(allIds).size, allIds.length);
  assert.ok(
    model.diagnostics.some(({ type }) => type === "missing-application-id"),
  );
});

test("filters by route, application ID, and selected menu while retaining ancestors", () => {
  const model = normalizeNavigationTree(response);
  const app = model.applications[0];
  const menu = app.children[1];
  const scoped = buildNavigationTree(model, app.id, menu.id);
  const filtered = filterTree(scoped, {
    query: "app-a",
    predicate: (node) => node.type !== "item" || Boolean(node.route?.trim()),
  });
  const nodes = flattenTree(filtered).map(({ node }) => node);

  assert.equal(nodes.filter((node) => node.type === "application").length, 1);
  assert.equal(nodes.filter((node) => node.type === "menu").length, 1);
  assert.ok(nodes.every((node) => node.type !== "item" || node.route));
  assert.ok(
    nodes.some((node) => node.type === "item" && node.route === "/users"),
  );
  assert.ok(!nodes.some((node) => node.type === "item" && node.route === ""));
});

test("exports only contract fields and includes routes in the text representation", () => {
  const model = normalizeNavigationTree(response, [
    { id: "app-a", name: "Aplicación" },
  ]);
  const exported = buildNavigationTreeExport(model, model.applications[0].id);
  const serialized = JSON.stringify(exported);
  const text = formatNavigationTreeText(model, model.applications[0].id);

  assert.equal(exported.exportType, "normalized-navigation-tree");
  assert.equal(exported.applications.length, 1);
  assert.equal(exported.applications[0].menus[0].items[0].route, "/users");
  assert.match(text, /Usuarios → \/users/);
  assert.doesNotMatch(serialized, /must-not-export|secret/);
});

test("accepts empty menus and rejects incompatible response or item collections", () => {
  assert.deepEqual(
    normalizeNavigationTree({
      user: { id: "user-empty" },
      menus: [],
    }).metrics,
    {
      applications: 0,
      unidentifiedApplicationGroups: 0,
      menus: 0,
      itemInstances: 0,
      uniqueItems: 0,
      distinctRoutes: 0,
      menusWithoutItems: 0,
      itemsWithoutRoute: 0,
    },
  );
  assert.throws(
    () => normalizeNavigationTree({ user: {}, menus: {} }),
    NavigationTreeContractError,
  );
  assert.throws(
    () =>
      normalizeNavigationTree({
        user: { id: "user" },
        menus: [{ id: "menu", items: {} }],
      }),
    NavigationTreeContractError,
  );
  const missingItems = normalizeNavigationTree({
    user: { id: "user" },
    menus: [{ id: "menu", applicationId: "app" }],
  });
  assert.equal(missingItems.metrics.menusWithoutItems, 1);
  assert.ok(
    missingItems.diagnostics.some(
      ({ type, entityType }) =>
        type === "missing-collection" && entityType === "items",
    ),
  );
});

test("requests the documented menu-tree endpoint through the shared API client", async () => {
  const { navigationTreeServices } = await serviceServer.ssrLoadModule(
    "/src/modules/users/services/navigationTreeServices.js",
  );
  const result = await navigationTreeServices.getNavigationTree("user/id");

  assert.equal(navigationRequests[0], "/users/user%2Fid/menu-tree");
  assert.deepEqual(result, { user: { id: "user-1" }, menus: [] });
  assert.throws(
    () => navigationTreeServices.getNavigationTree(""),
    /identificar el usuario/,
  );
});
