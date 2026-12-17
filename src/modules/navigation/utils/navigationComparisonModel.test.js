import assert from "node:assert/strict";
import test from "node:test";
import {
  compareNavigationResults,
  formatNavigationComparisonText,
  getComparisonEntries,
} from "./navigationComparisonModel.js";
import { normalizeNavigationSimulation } from "./navigationSimulationModel.js";

function simulation(menus, subjectId = "subject") {
  return normalizeNavigationSimulation(menus, "user", subjectId);
}

const menuA = [
  {
    id: "menu-1",
    applicationId: "app-1",
    name: "Administration",
    icon: "settings",
    items: [
      {
        id: "item-1",
        name: "Users",
        route: "/users",
        icon: "users",
      },
    ],
  },
];

test("treats identical configurations as equivalent regardless of subject identity", () => {
  const comparison = compareNavigationResults(
    simulation(menuA, "user-a"),
    simulation(menuA, "user-b"),
  );

  assert.equal(comparison.isEquivalent, true);
  assert.equal(comparison.menus.matched.length, 1);
  assert.equal(comparison.items.matched.length, 1);
  assert.equal(comparison.menuAssociations.matched.length, 1);
  assert.equal(comparison.itemAssociations.matched.length, 1);
});

test("does not treat menu or item ordering as a functional difference", () => {
  const reordered = [
    {
      id: "menu-2",
      applicationId: "app-1",
      name: "Reports",
      items: [{ id: "item-2", name: "Audit", route: "/audit" }],
    },
    {
      ...menuA[0],
      items: [...menuA[0].items].reverse(),
    },
  ];
  const comparison = compareNavigationResults(
    simulation([
      ...menuA,
      {
        id: "menu-2",
        applicationId: "app-1",
        name: "Reports",
        items: [{ id: "item-2", name: "Audit", route: "/audit" }],
      },
    ]),
    simulation(reordered),
  );

  assert.equal(comparison.isEquivalent, true);
});

test("separates changed menu and item fields from exclusive entities", () => {
  const modified = [
    {
      ...menuA[0],
      name: "Access",
      items: [
        {
          ...menuA[0].items[0],
          name: "Accounts",
          route: "/accounts",
          icon: "contact",
        },
      ],
    },
    {
      id: "menu-only-b",
      applicationId: "app-1",
      name: "Reports",
      items: [{ id: "item-only-b", name: "Report", route: "/report" }],
    },
  ];
  const comparison = compareNavigationResults(
    simulation(menuA),
    simulation(modified),
  );

  assert.deepEqual(
    comparison.menus.modified[0].differences.map(({ field }) => field),
    ["name"],
  );
  assert.deepEqual(
    comparison.items.modified[0].differences.map(({ field }) => field),
    ["name", "route", "icon"],
  );
  assert.equal(comparison.menus.onlyB.length, 1);
  assert.equal(comparison.items.onlyB.length, 1);
  assert.equal(comparison.isEquivalent, false);
});

test("reports reassociations separately from menu and item entity identity", () => {
  const reassociated = [
    {
      ...menuA[0],
      applicationId: "app-2",
    },
  ];
  const comparison = compareNavigationResults(
    simulation(menuA),
    simulation(reassociated),
  );

  assert.equal(comparison.menus.matched.length, 1);
  assert.equal(comparison.items.matched.length, 1);
  assert.equal(comparison.menuAssociations.onlyA.length, 1);
  assert.equal(comparison.menuAssociations.onlyB.length, 1);
  assert.equal(comparison.itemAssociations.onlyA.length, 1);
  assert.equal(comparison.itemAssociations.onlyB.length, 1);
  assert.ok(
    getComparisonEntries(comparison).some(
      ({ category }) => category === "menu-association",
    ),
  );
});

test("surfaces inconsistent duplicate identifiers and includes differences in text output", () => {
  const inconsistent = [...menuA, { ...menuA[0], name: "Conflicting name" }];
  const left = simulation(inconsistent);
  const comparison = compareNavigationResults(left, simulation(menuA));
  const text = formatNavigationComparisonText(
    left,
    simulation(menuA),
    comparison,
  );

  assert.ok(comparison.inconsistencies.length > 0);
  assert.equal(comparison.isEquivalent, false);
  assert.match(text, /Inconsistencias:/);
  assert.match(text, /inconsistency/);
});
