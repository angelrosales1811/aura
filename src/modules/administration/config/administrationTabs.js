function createTabs(definitions) {
  return definitions.map(([id, label, view]) => ({ id, label, view }));
}

export const APPLICATION_TABS = createTabs([
  ["crud", "Catálogo", "table"],
  ["relations", "Relaciones", "relations"],
  ["users", "Usuarios", "relations"],
  ["diagram", "Diagrama", "diagram"],
]);

export const ROLE_TABS = createTabs([
  ["crud", "Catálogo", "table"],
  ["permissions", "Permisos", "relations"],
  ["modules", "Módulos", "relations"],
  ["menus", "Menús", "relations"],
  ["relations", "Relaciones", "relations"],
  ["users", "Usuarios", "relations"],
  ["rbac-matrix", "Matriz RBAC", "placeholder"],
  ["diagram", "Diagrama", "diagram"],
]);

export const MODULE_TABS = createTabs([
  ["crud", "Catálogo", "table"],
  ["resources", "Recursos", "relations"],
  ["relations", "Relaciones", "relations"],
  ["diagram", "Diagrama", "diagram"],
]);

export const RESOURCE_TABS = createTabs([
  ["crud", "Catálogo", "table"],
  ["relations", "Relaciones", "relations"],
  ["diagram", "Diagrama", "diagram"],
]);

export const PERMISSION_TABS = createTabs([
  ["crud", "Catálogo", "table"],
  ["relations", "Relaciones", "relations"],
  ["cache-health", "Cache Health", "placeholder"],
  ["effective", "Effective", "placeholder"],
]);
