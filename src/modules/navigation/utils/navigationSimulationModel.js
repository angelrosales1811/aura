const SUBJECT_TYPES = new Set(["user", "role"]);
const ALL_APPLICATIONS = "";
export const UNIDENTIFIED_APPLICATION = "__unidentified_application__";

export class NavigationSimulationContractError extends Error {
  constructor(message) {
    super(message);
    this.name = "NavigationSimulationContractError";
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeIdentifier(value, entityType, diagnostics) {
  if (value === undefined || value === null || value === "") {
    diagnostics.push({
      type: `missing-${entityType}-id`,
      entityType,
      message: `Un ${entityType} no incluye un identificador.`,
    });
    return null;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    diagnostics.push({
      type: `invalid-${entityType}-id`,
      entityType,
      message: `El identificador de ${entityType} no es texto ni número.`,
    });
    return null;
  }
  const id = String(value).trim();
  if (!id) {
    diagnostics.push({
      type: `missing-${entityType}-id`,
      entityType,
      message: `Un ${entityType} no incluye un identificador.`,
    });
    return null;
  }
  return id;
}

function readOptionalText(record, field, entityType, diagnostics) {
  const value = record[field];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    diagnostics.push({
      type: `invalid-${entityType}-${field}`,
      entityType,
      message: `El campo ${field} de ${entityType} debe ser texto.`,
    });
    return null;
  }
  return value;
}

function entityKey(type, id, fallback) {
  return id !== null
    ? `${type}:${JSON.stringify(id)}`
    : `${type}:unidentified:${JSON.stringify(fallback)}`;
}

function uniqueVisualKey(baseKey, seenVisualKeys) {
  let key = baseKey;
  let duplicate = 1;
  while (seenVisualKeys.has(key)) {
    duplicate += 1;
    key = `${baseKey}:duplicate-${duplicate}`;
  }
  seenVisualKeys.add(key);
  return key;
}

function addDuplicateAssociationDiagnostic(
  seenAssociations,
  associationKey,
  entityType,
  id,
  diagnostics,
) {
  if (seenAssociations.has(associationKey)) {
    diagnostics.push({
      type: `duplicate-${entityType}-association`,
      entityType,
      entityId: id,
      message: `Se encontró una asociación duplicada de ${entityType}.`,
    });
  } else {
    seenAssociations.add(associationKey);
  }
}

function normalizeMenu(
  record,
  seenVisualKeys,
  seenMenuAssociations,
  seenItemAssociations,
  diagnostics,
) {
  if (!isRecord(record)) {
    throw new NavigationSimulationContractError(
      "La respuesta contiene un menú que no es un objeto.",
    );
  }
  const id = normalizeIdentifier(record.id, "menú", diagnostics);
  const applicationId = normalizeIdentifier(
    record.applicationId,
    "application",
    diagnostics,
  );
  const name = readOptionalText(record, "name", "menú", diagnostics);
  const icon = readOptionalText(record, "icon", "menú", diagnostics);
  const key = entityKey("menu", id, [applicationId, name, icon]);
  const associationKey = JSON.stringify([
    "menu-application",
    applicationId,
    key,
  ]);
  addDuplicateAssociationDiagnostic(
    seenMenuAssociations,
    associationKey,
    "menú",
    id,
    diagnostics,
  );
  const visualKey = uniqueVisualKey(
    JSON.stringify(["menu", applicationId, key]),
    seenVisualKeys,
  );

  if (
    record.items !== undefined &&
    record.items !== null &&
    !Array.isArray(record.items)
  ) {
    throw new NavigationSimulationContractError(
      `La propiedad items del menú ${id ?? name ?? "sin identificar"} no es un arreglo.`,
    );
  }
  if (record.items === undefined || record.items === null) {
    diagnostics.push({
      type: "missing-items",
      entityType: "menú",
      entityId: id,
      message: `El menú ${name ?? id ?? "sin identificar"} no incluye la colección items.`,
    });
  }

  const items = (record.items ?? []).map((item) => {
    if (!isRecord(item)) {
      throw new NavigationSimulationContractError(
        `La colección items del menú ${id ?? name ?? "sin identificar"} contiene un elemento inválido.`,
      );
    }
    const itemId = normalizeIdentifier(item.id, "elemento", diagnostics);
    const itemName = readOptionalText(item, "name", "elemento", diagnostics);
    const route = readOptionalText(item, "route", "elemento", diagnostics);
    const itemIcon = readOptionalText(item, "icon", "elemento", diagnostics);
    const itemKey = entityKey("item", itemId, [
      applicationId,
      key,
      itemName,
      route,
      itemIcon,
    ]);
    const itemAssociationKey = JSON.stringify([
      "menu-item",
      associationKey,
      itemKey,
    ]);
    addDuplicateAssociationDiagnostic(
      seenItemAssociations,
      itemAssociationKey,
      "elemento",
      itemId,
      diagnostics,
    );

    return {
      id: itemId,
      entityKey: itemKey,
      associationKey: itemAssociationKey,
      visualKey: uniqueVisualKey(
        JSON.stringify(["item", visualKey, itemKey]),
        seenVisualKeys,
      ),
      applicationId,
      menuId: id,
      menuKey: key,
      menuAssociationKey: associationKey,
      name: itemName,
      route,
      icon: itemIcon,
      raw: item,
    };
  });

  return {
    id,
    entityKey: key,
    associationKey,
    visualKey,
    applicationId,
    name,
    icon,
    items,
    raw: record,
  };
}

export function getNavigationMetrics(menus = []) {
  const items = menus.flatMap((menu) => menu.items);
  const routeCounts = new Map();
  items.forEach((item) => {
    if (typeof item.route === "string" && item.route.trim()) {
      routeCounts.set(item.route, (routeCounts.get(item.route) ?? 0) + 1);
    }
  });
  return {
    applications: new Set(
      menus
        .map((menu) => menu.applicationId)
        .filter((applicationId) => applicationId !== null),
    ).size,
    unidentifiedApplications: new Set(
      menus
        .filter((menu) => menu.applicationId === null)
        .map((menu) => menu.applicationId),
    ).size,
    menus: menus.length,
    itemOccurrences: items.length,
    uniqueItems: new Set(items.map((item) => item.entityKey)).size,
    distinctRoutes: routeCounts.size,
    emptyMenus: menus.filter((menu) => menu.items.length === 0).length,
    itemsWithoutRoute: items.filter((item) => !item.route || !item.route.trim())
      .length,
    sharedRoutes: [...routeCounts.values()].filter((count) => count > 1).length,
  };
}

export function normalizeNavigationSimulation(
  response,
  subjectType,
  subjectId,
) {
  if (!SUBJECT_TYPES.has(subjectType)) {
    throw new NavigationSimulationContractError(
      "El tipo de entidad debe ser usuario o rol.",
    );
  }
  if (!Array.isArray(response)) {
    throw new NavigationSimulationContractError(
      "La respuesta de navegación debe ser un arreglo de menús.",
    );
  }
  if (typeof subjectId !== "string" || !subjectId.trim()) {
    throw new NavigationSimulationContractError(
      "No se recibió un identificador válido para la simulación.",
    );
  }

  const diagnostics = [];
  const seenVisualKeys = new Set();
  const seenMenuAssociations = new Set();
  const seenItemAssociations = new Set();
  const menus = response.map((menu) =>
    normalizeMenu(
      menu,
      seenVisualKeys,
      seenMenuAssociations,
      seenItemAssociations,
      diagnostics,
    ),
  );
  const applicationsById = new Map();
  menus.forEach((menu) => {
    const applicationKey = JSON.stringify(menu.applicationId);
    if (!applicationsById.has(applicationKey)) {
      applicationsById.set(applicationKey, {
        applicationId: menu.applicationId,
        menus: [],
      });
    }
    applicationsById.get(applicationKey).menus.push(menu);
  });
  const applications = [...applicationsById.values()];

  return {
    subjectType,
    subjectId: subjectId.trim(),
    raw: response,
    applications,
    menus,
    metrics: getNavigationMetrics(menus),
    diagnostics,
  };
}

export function filterNavigationSimulation(
  simulation,
  applicationFilter = ALL_APPLICATIONS,
) {
  if (
    !simulation ||
    !applicationFilter ||
    applicationFilter === ALL_APPLICATIONS
  ) {
    return simulation;
  }
  const applicationId =
    applicationFilter === UNIDENTIFIED_APPLICATION
      ? null
      : String(applicationFilter);
  const menus = simulation.menus.filter(
    (menu) => menu.applicationId === applicationId,
  );
  const applications = simulation.applications.filter(
    (application) => application.applicationId === applicationId,
  );
  return {
    ...simulation,
    applications,
    menus,
    metrics: getNavigationMetrics(menus),
  };
}

export function buildNavigationSimulationExport(simulation) {
  return {
    exportType: "navigation-simulation",
    subjectType: simulation.subjectType,
    subjectId: simulation.subjectId,
    applications: simulation.applications.map((application) => ({
      applicationId: application.applicationId,
      menus: application.menus.map((menu) => ({
        id: menu.id,
        applicationId: menu.applicationId,
        name: menu.name,
        icon: menu.icon,
        items: menu.items.map((item) => ({
          id: item.id,
          name: item.name,
          route: item.route,
          icon: item.icon,
        })),
      })),
    })),
    metrics: { ...simulation.metrics },
  };
}

export function formatNavigationSimulationText(simulation) {
  const lines = [
    "Simulación de navegación",
    `Tipo: ${simulation.subjectType === "user" ? "Usuario" : "Rol"}`,
    `ID: ${simulation.subjectId}`,
    `Aplicaciones identificadas: ${simulation.metrics.applications}`,
    `Menús: ${simulation.metrics.menus}`,
    `Elementos: ${simulation.metrics.itemOccurrences}`,
    `Elementos únicos: ${simulation.metrics.uniqueItems}`,
    `Rutas distintas: ${simulation.metrics.distinctRoutes}`,
  ];
  simulation.applications.forEach((application) => {
    lines.push(
      "",
      `Aplicación: ${application.applicationId ?? "ID no disponible"}`,
    );
    application.menus.forEach((menu) => {
      lines.push(
        `  ${menu.name ?? "Menú sin nombre"} (${menu.id ?? "ID no disponible"})`,
      );
      if (!menu.items.length) lines.push("    (sin elementos)");
      menu.items.forEach((item) => {
        lines.push(
          `    - ${item.name ?? "Elemento sin nombre"}: ${item.route || "sin ruta"}`,
        );
      });
    });
  });
  return lines.join("\n");
}
