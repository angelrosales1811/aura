import assert from "node:assert/strict";
import { test } from "node:test";
import { sanitizeFilename } from "./downloadFile.js";

test("sanitizes a download filename without losing readable Unicode names", () => {
  assert.equal(
    sanitizeFilename("Ángel Rosales / Usuario"),
    "Angel-Rosales-Usuario",
  );
  assert.equal(sanitizeFilename("../../"), "usuario");
  assert.equal(sanitizeFilename("a".repeat(80)).length, 60);
});
