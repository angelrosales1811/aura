import assert from "node:assert/strict";
import { test } from "node:test";
import { formatInputLabel } from "./formatInputLabel.js";

test("capitalizes input labels while keeping connectors lowercase", () => {
  assert.equal(formatInputLabel("CÓDIGO DE PERMISO"), "Código de Permiso");
  assert.equal(formatInputLabel("asociar módulo a rol con permisos"), "Asociar Módulo a Rol con Permisos");
  assert.equal(formatInputLabel("elemento del menú y aplicación"), "Elemento del Menú y Aplicación");
  assert.equal(formatInputLabel("de USUARIO"), "De Usuario");
  assert.equal(formatInputLabel("IP DE USUARIO"), "IP de Usuario");
  assert.equal(formatInputLabel(""), "");
});
