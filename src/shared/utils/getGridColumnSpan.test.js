import assert from "node:assert/strict";
import test from "node:test";
import { getGridColumnSpan } from "./getGridColumnSpan.js";
import { CATALOG_VIEW_FIELD_SPANS as spans } from "../../modules/administration/config/catalogViewLayout.js";

test("resolves configured widths for snake_case and camelCase fields", () => {
  for (const key of [
    "name",
    "external_name",
    "externalName",
    "internal_name",
    "internalName",
    "code",
  ]) {
    assert.equal(getGridColumnSpan(key, spans), 2, key);
  }
  assert.equal(getGridColumnSpan("description", spans), 4);
});

test("keeps permission codes and other fields at one column", () => {
  for (const key of [
    "permission_code",
    "permissionCode",
    "route",
    "icon",
    "external_name_application",
  ]) {
    assert.equal(getGridColumnSpan(key, spans), 1, key);
  }
});
