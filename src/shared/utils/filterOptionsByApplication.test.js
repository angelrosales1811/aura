import assert from "node:assert/strict";
import test from "node:test";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas.js";
import {
  filterOptionsByApplication,
  getOptionApplicationId,
} from "./filterOptionsByApplication.js";

test("marks only existing application-filtered relationships as scoped", () => {
  for (const relationType of [
    "role-modules",
    "module-resources",
    "role-permissions",
    "role-menus",
    "menu-elements",
  ]) {
    assert.equal(RELATION_SCHEMAS[relationType].applicationScoped, true);
  }
  assert.notEqual(RELATION_SCHEMAS["user-roles"].applicationScoped, true);
});

test("filters direct application ownership in camelCase and snake_case", () => {
  const options = [
    { id: "role-a", applicationId: "app-a" },
    { id: "module-a", application_id: "app-a" },
    { id: "role-b", applicationId: "app-b" },
    { id: "unscoped" },
  ];

  assert.deepEqual(
    filterOptionsByApplication(options, "app-a").map(({ id }) => id),
    ["role-a", "module-a"],
  );
});

test("supports documented nested application ownership and fails closed", () => {
  const options = [
    { id: "menu-a", application: { id: "app-a" } },
    { id: "item-a", module: { applicationId: "app-a" } },
    { id: "menu-b", application_id: "app-b" },
  ];

  assert.deepEqual(
    filterOptionsByApplication(options, "app-a").map(({ id }) => id),
    ["menu-a", "item-a"],
  );
  assert.deepEqual(filterOptionsByApplication(options, ""), []);
});

test("safely handles missing options before an entity is selected", () => {
  assert.equal(getOptionApplicationId(undefined), undefined);
  assert.equal(getOptionApplicationId(null), undefined);
  assert.deepEqual(
    filterOptionsByApplication([undefined, null, { id: "unscoped" }], "app-a"),
    [],
  );
});
