import { buildNavigationSimulationExport } from "./navigationSimulationModel.js";

const ENTITY_FIELDS = {
  menus: ["name", "icon"],
  items: ["name", "route", "icon"],
};

function sameValue(left, right) {
  return Object.is(left ?? null, right ?? null);
}

function displayLabel(record, fallback) {
  return record?.name || record?.id || fallback;
}

function addEntity(map, key, record, fields, kind, diagnostics, side) {
  const existing = map.get(key);
  if (!existing) {
    map.set(key, record);
    return;
  }
  const differences = fields
    .filter((field) => !sameValue(existing[field], record[field]))
    .map((field) => ({
      field,
      value: existing[field] ?? null,
      conflictingValue: record[field] ?? null,
    }));
  if (differences.length) {
    diagnostics.push({
      type: `conflicting-${kind}`,
      entityType: kind,
      entityId: record.id,
      side,
      message: `El UUID de ${kind} aparece con datos diferentes en la misma respuesta.`,
      differences,
    });
  }
}

function collectEntities(simulation, side, diagnostics) {
  const applications = new Map();
  const menus = new Map();
  const menuAssociations = new Map();
  const items = new Map();
  const itemAssociations = new Map();

  simulation.applications.forEach(({ applicationId }) => {
    if (applicationId === null) return;
    const key = `application:${JSON.stringify(applicationId)}`;
    applications.set(key, {
      key,
      id: applicationId,
      label: applicationId,
      applicationId,
    });
  });

  simulation.menus.forEach((menu) => {
    const menuRecord = {
      key: menu.entityKey,
      id: menu.id,
      label: displayLabel(menu, "Menú sin nombre"),
      name: menu.name,
      icon: menu.icon,
      applicationId: menu.applicationId,
    };
    addEntity(
      menus,
      menu.entityKey,
      menuRecord,
      ENTITY_FIELDS.menus,
      "menú",
      diagnostics,
      side,
    );
    menuAssociations.set(menu.associationKey, {
      key: menu.associationKey,
      id: menu.id,
      label: menuRecord.label,
      applicationId: menu.applicationId,
      menuId: menu.id,
      menuKey: menu.entityKey,
    });

    menu.items.forEach((item) => {
      const itemRecord = {
        key: item.entityKey,
        id: item.id,
        label: displayLabel(item, "Elemento sin nombre"),
        name: item.name,
        route: item.route,
        icon: item.icon,
        applicationId: item.applicationId,
        menuId: item.menuId,
        menuName: menu.name,
      };
      addEntity(
        items,
        item.entityKey,
        itemRecord,
        ENTITY_FIELDS.items,
        "elemento",
        diagnostics,
        side,
      );
      itemAssociations.set(item.associationKey, {
        key: item.associationKey,
        id: item.id,
        label: itemRecord.label,
        applicationId: item.applicationId,
        menuId: item.menuId,
        itemId: item.id,
        menuName: menu.name,
        itemName: item.name,
      });
    });
  });

  simulation.diagnostics.forEach((diagnostic) => {
    diagnostics.push({
      ...diagnostic,
      side,
    });
  });

  return { applications, menus, menuAssociations, items, itemAssociations };
}

function compareMaps(category, mapA, mapB, fields = []) {
  const matched = [];
  const onlyA = [];
  const onlyB = [];
  const modified = [];
  const keys = new Set([...mapA.keys(), ...mapB.keys()]);

  keys.forEach((key) => {
    const a = mapA.get(key) ?? null;
    const b = mapB.get(key) ?? null;
    const base = {
      category,
      key,
      entityId: a?.id ?? b?.id ?? null,
      label: a?.label ?? b?.label ?? category,
      a,
      b,
    };
    if (a && !b) {
      onlyA.push({ ...base, status: "only-a" });
      return;
    }
    if (!a && b) {
      onlyB.push({ ...base, status: "only-b" });
      return;
    }
    const differences = fields
      .filter((field) => !sameValue(a[field], b[field]))
      .map((field) => ({
        field,
        valueA: a[field] ?? null,
        valueB: b[field] ?? null,
      }));
    if (differences.length) {
      modified.push({ ...base, status: "modified", differences });
    } else {
      matched.push({ ...base, status: "matched", differences: [] });
    }
  });

  return {
    matched,
    onlyA,
    onlyB,
    modified,
    all: [...matched, ...onlyA, ...onlyB, ...modified],
  };
}

function hasDifferences(group) {
  return (
    group.onlyA.length > 0 ||
    group.onlyB.length > 0 ||
    group.modified.length > 0
  );
}

export function compareNavigationResults(simulationA, simulationB) {
  if (
    !simulationA ||
    !simulationB ||
    !Array.isArray(simulationA.menus) ||
    !Array.isArray(simulationB.menus)
  ) {
    throw new TypeError(
      "Se requieren dos resultados de navegación normalizados.",
    );
  }

  const inconsistencies = [];
  const entitiesA = collectEntities(simulationA, "A", inconsistencies);
  const entitiesB = collectEntities(simulationB, "B", inconsistencies);
  const applications = compareMaps(
    "application",
    entitiesA.applications,
    entitiesB.applications,
  );
  const menus = compareMaps(
    "menu",
    entitiesA.menus,
    entitiesB.menus,
    ENTITY_FIELDS.menus,
  );
  const menuAssociations = compareMaps(
    "menu-association",
    entitiesA.menuAssociations,
    entitiesB.menuAssociations,
  );
  const items = compareMaps(
    "item",
    entitiesA.items,
    entitiesB.items,
    ENTITY_FIELDS.items,
  );
  const itemAssociations = compareMaps(
    "item-association",
    entitiesA.itemAssociations,
    entitiesB.itemAssociations,
  );
  const metrics = {
    applications: applications.all.length,
    menusMatched: menus.matched.length,
    menusOnlyA: menus.onlyA.length,
    menusOnlyB: menus.onlyB.length,
    menusModified: menus.modified.length,
    itemsMatched: items.matched.length,
    itemsOnlyA: items.onlyA.length,
    itemsOnlyB: items.onlyB.length,
    itemsModified: items.modified.length,
    menuAssociationsOnlyA: menuAssociations.onlyA.length,
    menuAssociationsOnlyB: menuAssociations.onlyB.length,
    itemAssociationsOnlyA: itemAssociations.onlyA.length,
    itemAssociationsOnlyB: itemAssociations.onlyB.length,
    inconsistencies: inconsistencies.length,
  };
  const isEquivalent =
    !hasDifferences(applications) &&
    !hasDifferences(menus) &&
    !hasDifferences(menuAssociations) &&
    !hasDifferences(items) &&
    !hasDifferences(itemAssociations) &&
    inconsistencies.length === 0;

  return {
    applications,
    menus,
    menuAssociations,
    items,
    itemAssociations,
    inconsistencies,
    metrics,
    isEquivalent,
  };
}

export function getComparisonEntries(comparison) {
  return [
    ...comparison.applications.all,
    ...comparison.menus.all,
    ...comparison.menuAssociations.all,
    ...comparison.items.all,
    ...comparison.itemAssociations.all,
    ...comparison.inconsistencies.map((issue) => ({
      ...issue,
      category: "inconsistency",
      status: "inconsistent",
      label: issue.message,
    })),
  ];
}

export function buildNavigationComparisonExport(
  simulationA,
  simulationB,
  comparison,
) {
  const projectGroup = (group) => ({
    matched: group.matched,
    onlyA: group.onlyA,
    onlyB: group.onlyB,
    modified: group.modified,
  });
  return {
    exportType: "navigation-comparison",
    simulationA: buildNavigationSimulationExport(simulationA),
    simulationB: buildNavigationSimulationExport(simulationB),
    comparison: {
      applications: projectGroup(comparison.applications),
      menus: projectGroup(comparison.menus),
      menuAssociations: projectGroup(comparison.menuAssociations),
      items: projectGroup(comparison.items),
      itemAssociations: projectGroup(comparison.itemAssociations),
      inconsistencies: comparison.inconsistencies,
      metrics: { ...comparison.metrics },
      isEquivalent: comparison.isEquivalent,
    },
  };
}

export function formatNavigationComparisonText(
  simulationA,
  simulationB,
  comparison,
) {
  const lines = [
    "Comparación de navegación",
    `A: ${simulationA.subjectType} ${simulationA.subjectId}`,
    `B: ${simulationB.subjectType} ${simulationB.subjectId}`,
    `Menús coincidentes: ${comparison.metrics.menusMatched}`,
    `Menús exclusivos de A: ${comparison.metrics.menusOnlyA}`,
    `Menús exclusivos de B: ${comparison.metrics.menusOnlyB}`,
    `Menús modificados: ${comparison.metrics.menusModified}`,
    `Elementos coincidentes: ${comparison.metrics.itemsMatched}`,
    `Elementos exclusivos de A: ${comparison.metrics.itemsOnlyA}`,
    `Elementos exclusivos de B: ${comparison.metrics.itemsOnlyB}`,
    `Elementos modificados: ${comparison.metrics.itemsModified}`,
    `Asociaciones menú-elemento exclusivas de A: ${comparison.metrics.itemAssociationsOnlyA}`,
    `Asociaciones menú-elemento exclusivas de B: ${comparison.metrics.itemAssociationsOnlyB}`,
    `Inconsistencias: ${comparison.metrics.inconsistencies}`,
  ];

  getComparisonEntries(comparison).forEach((entry) => {
    if (entry.status === "matched") return;
    lines.push("", `${entry.category}: ${entry.label} [${entry.status}]`);
    entry.differences?.forEach((difference) => {
      lines.push(
        `  ${difference.field}: A=${difference.valueA ?? "—"} | B=${difference.valueB ?? "—"}`,
      );
    });
  });
  return lines.join("\n");
}
