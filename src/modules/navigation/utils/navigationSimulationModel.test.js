import assert from "node:assert/strict";
import test from "node:test";
import {
  buildNavigationSimulationExport,
  filterNavigationSimulation,
  formatNavigationSimulationText,
  NavigationSimulationContractError,
  normalizeNavigationSimulation,
  UNIDENTIFIED_APPLICATION,
} from "./navigationSimulationModel.js";

const response = [
  {
    id: "menu-a",
    applicationId: "app-a",
    name: "Administration",
    icon: "settings",
    secret: "must-not-export",
    items: [
      {
        id: "item-shared",
        name: "Users",
        route: "/users",
        icon: "users",
        secret: "must-not-export",
      },
      { id: "item-audit", name: "Audit", route: "/audit", icon: "history" },
    ],
  },
  {
    id: "menu-empty",
    applicationId: "app-a",
    name: "Empty",
    items: [],
  },
  {
    id: "menu-b",
    applicationId: "app-b",
    name: "Reports",
    items: [
      { id: "item-shared", name: "Users", route: "/users", icon: "users" },
      { id: "item-no-route", name: "No route", route: "" },
    ],
  },
  {
    id: "menu-unidentified-app",
    name: "Unidentified application",
    items: [],
  },
];

test("normalizes menu instances, application groups, metrics, and diagnostics without mutation", () => {
  const original = structuredClone(response);
  const simulation = normalizeNavigationSimulation(response, "user", "user-1");

  assert.equal(simulation.applications.length, 3);
  assert.equal(simulation.metrics.applications, 2);
  assert.equal(simulation.metrics.menus, 4);
  assert.equal(simulation.metrics.itemOccurrences, 4);
  assert.equal(simulation.metrics.uniqueItems, 3);
  assert.equal(simulation.metrics.distinctRoutes, 2);
  assert.equal(simulation.metrics.emptyMenus, 2);
  assert.equal(simulation.metrics.itemsWithoutRoute, 1);
  assert.equal(simulation.metrics.sharedRoutes, 1);
  assert.ok(
    simulation.diagnostics.some(
      ({ type }) => type === "missing-application-id",
    ),
  );
  assert.ok(simulation.menus.every((menu) => !("sourceIndex" in menu)));
  assert.equal(new Set(simulation.menus.map((menu) => menu.visualKey)).size, 4);
  assert.deepEqual(response, original);
});

test("filters to an application or unidentified application without mutating the snapshot", () => {
  const simulation = normalizeNavigationSimulation(response, "role", "role-1");

  const appA = filterNavigationSimulation(simulation, "app-a");
  const unidentified = filterNavigationSimulation(
    simulation,
    UNIDENTIFIED_APPLICATION,
  );

  assert.deepEqual(
    appA.menus.map((menu) => menu.id),
    ["menu-a", "menu-empty"],
  );
  assert.equal(appA.metrics.itemsWithoutRoute, 0);
  assert.equal(unidentified.menus[0].id, "menu-unidentified-app");
  assert.equal(simulation.menus.length, 4);
});

test("exports only allowed menu and item fields and formats the selected subject", () => {
  const simulation = normalizeNavigationSimulation(response, "role", "role-1");
  const exported = buildNavigationSimulationExport(simulation);
  const serialized = JSON.stringify(exported);
  const text = formatNavigationSimulationText(simulation);

  assert.equal(exported.exportType, "navigation-simulation");
  assert.equal(exported.subjectType, "role");
  assert.equal(exported.applications[0].menus[0].items[0].route, "/users");
  assert.match(text, /Tipo: Rol/);
  assert.match(text, /\/audit/);
  assert.doesNotMatch(serialized, /must-not-export|secret/);
});

test("rejects incompatible response shapes, collections, and subject types", () => {
  assert.throws(
    () => normalizeNavigationSimulation({ menus: [] }, "user", "user-1"),
    NavigationSimulationContractError,
  );
  assert.throws(
    () =>
      normalizeNavigationSimulation(
        [{ id: "menu", applicationId: "app", items: {} }],
        "user",
        "user-1",
      ),
    /items/,
  );
  assert.throws(
    () =>
      normalizeNavigationSimulation(
        [{ id: "menu", applicationId: "app", items: [null] }],
        "user",
        "user-1",
      ),
    /elemento inválido/,
  );
  assert.throws(
    () => normalizeNavigationSimulation([], "application", "app-1"),
    /tipo de entidad/,
  );
});
