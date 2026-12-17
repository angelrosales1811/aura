import assert from "node:assert/strict";
import test from "node:test";
import { redactAuditExport } from "./auditExport.js";

test("redacts nested credentials and comparison values without mutating audit data", () => {
  const original = {
    event: {
      newValues: {
        token: "secret-token",
        nested: { password: "secret-password", name: "valid" },
      },
    },
    differences: [
      { field: "accessToken", oldValue: "secret-old", newValue: "secret-new" },
      { field: "value", path: "password.value", oldValue: "nested-secret" },
    ],
  };
  const result = redactAuditExport(original);
  assert.doesNotMatch(
    JSON.stringify(result),
    /secret-token|secret-password|secret-old|secret-new|nested-secret/,
  );
  assert.equal(result.event.newValues.nested.name, "valid");
  assert.equal(original.event.newValues.token, "secret-token");
});
