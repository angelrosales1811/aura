import assert from "node:assert/strict";
import { test } from "node:test";
import { tooltipPosition } from "./tooltipPosition.js";

test("mantiene el tooltip dentro de la pantalla en el extremo derecho", () => {
  assert.deepEqual(
    tooltipPosition(
      { left: 950, width: 40, top: 100, bottom: 140 },
      { width: 200, height: 40 },
      { width: 1000, height: 600 },
    ),
    { left: 792, top: 52 },
  );
});

test("coloca el tooltip debajo si no cabe arriba y lo ajusta al borde inferior", () => {
  assert.deepEqual(
    tooltipPosition(
      { left: 0, width: 40, top: 10, bottom: 50 },
      { width: 200, height: 100 },
      { width: 320, height: 140 },
    ),
    { left: 8, top: 32 },
  );
});
