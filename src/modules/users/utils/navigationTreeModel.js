import { flattenTree } from "./treeModel.js";

export class NavigationTreeContractError extends Error {
  constructor(message) {
    super(message);
    this.name = "NavigationTreeContractError";
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function identifier(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function displayName(entity, fallback) {
  const name = [
    entity?.fullName,
    entity?.full_name,
    entity?.name,
    entity?.externalName,
    entity?.email,
  ].find(
    (value) => value !== undefined && value !== null && String(value).trim(),
  );
  return name ? String(name) : fallback;
}

function uniqueNodeId(baseId, usedIds, diagnostics, type) {
  let nodeId = baseId;
  let duplicate = 1;
  while (usedIds.has(nodeId)) {
    duplicate += 1;
    nodeId = `${baseId}:duplicate-${duplicate}`;
  }
  usedIds.add(nodeId);
  if (nodeId !== baseId) {
    diagnostics.push({
      type: "duplicate-id",
      entityType: type,
      nodeId,
      message: `Se encontró una identidad duplicada para ${type}; se conservó como una instancia separada.`,
    });
  }
  return nodeId;
}

function encoded(value) {
  return encodeURIComponent(String(value));
}

function applicationRecord(applications, applicationId) {
  if (applicationId === null) return null;
  return (
    applications.find(
      (application) => identifier(application?.id) === applicationId,
    ) ?? null
  );
}

function normalizeMenu(menu, applicationId, menuIndex, usedIds, diagnostics) {
  if (!isRecord(menu)) {
    throw new NavigationTreeContractError(
      "La colección menus contiene un elemento que no es un objeto.",
    );
  }
  const menuId = identifier(menu.id);
  const applicationKey =
    applicationId === null ? "[missing]" : encoded(applicationId);
  const menuKey =
    menuId === null ? `missing-${menuIndex + 1}` : `id-${encoded(menuId)}`;
  const visualId = uniqueNodeId(
    `menu:${applicationKey}:${menuKey}`,
    usedIds,
    diagnostics,
    "menu",
  );
  if (menuId === null) {
    diagnostics.push({
      type: "missing-id",
      entityType: "menu",
      nodeId: visualId,
      message:
        "El menú no incluye un identificador; se usó una clave contextual.",
    });
  }
  if (applicationId === null) {
    diagnostics.push({
      type: "missing-application-id",
      entityType: "menu",
      nodeId: visualId,
      message: "El menú no incluye applicationId y quedó agrupado aparte.",
    });
  }
  const menuName = displayName(menu, "Menú sin nombre");
  if (menuName === "Menú sin nombre") {
    diagnostics.push({
      type: "missing-name",
      entityType: "menu",
      nodeId: visualId,
      message: "El menú no incluye un nombre visible.",
    });
  }
  if (
    menu.items !== undefined &&
    menu.items !== null &&
    !Array.isArray(menu.items)
  ) {
    throw new NavigationTreeContractError(
      `La colección items del menú ${menuId ?? "sin ID"} no es un arreglo.`,
    );
  }
  if (menu.items === undefined || menu.items === null) {
    diagnostics.push({
      type: "missing-collection",
      entityType: "items",
      nodeId: visualId,
      message: "La colección items del menú no está presente en la respuesta.",
    });
  }

  const items = (menu.items ?? []).map((item, itemIndex) => {
    if (!isRecord(item)) {
      throw new NavigationTreeContractError(
        `La colección items del menú ${menuId ?? "sin ID"} contiene un elemento inválido.`,
      );
    }
    const itemId = identifier(item.id);
    const itemKey =
      itemId === null ? `missing-${itemIndex + 1}` : `id-${encoded(itemId)}`;
    const itemVisualId = uniqueNodeId(
      `item:${visualId}:${itemKey}`,
      usedIds,
      diagnostics,
      "item",
    );
    if (itemId === null) {
      diagnostics.push({
        type: "missing-id",
        entityType: "item",
        nodeId: itemVisualId,
        message:
          "El elemento de menú no incluye un identificador; se usó una clave contextual.",
      });
    }
    const itemName = displayName(item, "Elemento sin nombre");
    if (itemName === "Elemento sin nombre") {
      diagnostics.push({
        type: "missing-name",
        entityType: "item",
        nodeId: itemVisualId,
        message: "El elemento de menú no incluye un nombre visible.",
      });
    }
    return {
      id: itemVisualId,
      entityId: itemId,
      type: "item",
      label: itemName,
      entity: item,
      applicationId,
      route: typeof item.route === "string" ? item.route : null,
      parentId: visualId,
      children: [],
    };
  });

  return {
    id: visualId,
    entityId: menuId,
    type: "menu",
    label: menuName,
    entity: menu,
    applicationId,
    parentId: null,
    children: items,
  };
}

export function normalizeNavigationTree(response, applicationCatalog = []) {
  if (
    !isRecord(response) ||
    !isRecord(response.user) ||
    !Array.isArray(response.menus)
  ) {
    throw new NavigationTreeContractError(
      "La respuesta del árbol no coincide con el contrato esperado (user y menus).",
    );
  }

  const diagnostics = [];
  const usedIds = new Set();
  const userId = identifier(response.user.id);
  const user = {
    id: `user:${userId === null ? "missing" : encoded(userId)}`,
    entityId: userId,
    type: "user",
    label: displayName(response.user, "Usuario"),
    entity: response.user,
    parentId: null,
    children: [],
  };
  if (userId === null) {
    diagnostics.push({
      type: "missing-id",
      entityType: "user",
      nodeId: user.id,
      message: "El usuario no incluye un identificador.",
    });
  }

  const groupedApplications = new Map();
  response.menus.forEach((menu, menuIndex) => {
    if (!isRecord(menu)) {
      throw new NavigationTreeContractError(
        "La colección menus contiene un elemento que no es un objeto.",
      );
    }
    const appId = identifier(menu.applicationId);
    const groupKey = appId === null ? "missing" : `id:${appId}`;
    if (!groupedApplications.has(groupKey)) {
      const record = applicationRecord(applicationCatalog, appId);
      const appNodeId =
        appId === null
          ? "application:[missing]"
          : `application:${encoded(appId)}`;
      groupedApplications.set(groupKey, {
        id: appNodeId,
        entityId: appId,
        type: "application",
        label:
          displayName(record, "") || appId || "Aplicación sin identificador",
        entity: record ?? { id: appId },
        applicationId: appId,
        parentId: user.id,
        children: [],
      });
    }
    const app = groupedApplications.get(groupKey);
    const menuNode = normalizeMenu(
      menu,
      appId,
      menuIndex,
      usedIds,
      diagnostics,
    );
    menuNode.parentId = app.id;
    app.children.push(menuNode);
  });

  const applications = [...groupedApplications.values()];
  user.children = applications;
  const model = {
    raw: response,
    user,
    applications,
    diagnostics,
  };
  model.metrics = getNavigationMetrics(model);
  return model;
}

export function buildNavigationTree(
  model,
  applicationNodeId = "",
  menuNodeId = "",
) {
  const applications = applicationNodeId
    ? model.applications.filter(
        (application) => application.id === applicationNodeId,
      )
    : model.applications;
  return {
    ...model.user,
    children: applications.map((application) => ({
      ...application,
      children: application.children
        .filter((menu) => !menuNodeId || menu.id === menuNodeId)
        .map((menu) => ({ ...menu, children: menu.children })),
    })),
  };
}

export function getNavigationMetrics(
  model,
  applicationNodeId = "",
  menuNodeId = "",
) {
  const nodes = flattenTree(
    buildNavigationTree(model, applicationNodeId, menuNodeId),
  ).map(({ node }) => node);
  const menus = nodes.filter((node) => node.type === "menu");
  const items = nodes.filter((node) => node.type === "item");
  return {
    applications: nodes.filter(
      (node) => node.type === "application" && node.entityId !== null,
    ).length,
    unidentifiedApplicationGroups: nodes.filter(
      (node) => node.type === "application" && node.entityId === null,
    ).length,
    menus: menus.length,
    itemInstances: items.length,
    uniqueItems: new Set(items.map((item) => item.entityId ?? item.id)).size,
    distinctRoutes: new Set(
      items
        .map((item) => item.route)
        .filter((route) => typeof route === "string" && route.trim()),
    ).size,
    menusWithoutItems: menus.filter((menu) => !menu.children.length).length,
    itemsWithoutRoute: items.filter((item) => !item.route || !item.route.trim())
      .length,
  };
}

function projectFields(record, fields) {
  const result = {};
  fields.forEach((field) => {
    if (record?.[field] !== undefined) result[field] = record[field];
  });
  return result;
}

function scopedApplications(model, applicationNodeId, menuNodeId) {
  return buildNavigationTree(model, applicationNodeId, menuNodeId).children;
}

export function buildNavigationTreeExport(
  model,
  applicationNodeId = "",
  menuNodeId = "",
) {
  return {
    exportType: "normalized-navigation-tree",
    source: "GET /users/{id}/menu-tree",
    user: projectFields(model.user.entity, ["id", "email", "fullName"]),
    applications: scopedApplications(model, applicationNodeId, menuNodeId).map(
      (application) => ({
        id: application.entityId,
        name: application.label,
        menus: application.children.map((menu) => ({
          ...projectFields(menu.entity, [
            "id",
            "icon",
            "name",
            "applicationId",
          ]),
          items: menu.children.map((item) =>
            projectFields(item.entity, ["id", "icon", "name", "route"]),
          ),
        })),
      }),
    ),
  };
}

export function formatNavigationTreeText(
  model,
  applicationNodeId = "",
  menuNodeId = "",
) {
  const lines = [
    `Usuario: ${model.user.label}`,
    `Correo: ${model.user.entity.email ?? "No disponible"}`,
    `ID: ${model.user.entityId ?? "No disponible"}`,
  ];
  scopedApplications(model, applicationNodeId, menuNodeId).forEach(
    (application) => {
      lines.push(
        "",
        `Aplicación: ${application.label}`,
        `ID de aplicación: ${application.entityId ?? "No disponible"}`,
      );
      application.children.forEach((menu) => {
        lines.push(`  Menú: ${menu.label}`);
        if (!menu.children.length) lines.push("    (sin elementos)");
        menu.children.forEach((item) => {
          lines.push(
            `    - ${item.label}${item.route ? ` → ${item.route}` : " (sin ruta)"}`,
          );
        });
      });
    },
  );
  return lines.join("\n");
}
