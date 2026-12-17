import { filterTree, flattenTree, matchesTreeNode } from "./treeModel.js";

const COLLECTIONS = {
  applications: ["applications"],
  roles: ["roles"],
  modules: ["modules"],
  resources: ["resources"],
  permissions: ["permissions"],
};

const DISPLAY_FIELDS = [
  "id",
  "code",
  "externalName",
  "internalName",
  "email",
  "fullName",
  "name",
];

export class AccessTreeContractError extends Error {
  constructor(message) {
    super(message);
    this.name = "AccessTreeContractError";
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function displayName(entity, fallback) {
  const value =
    entity.externalName ??
    entity.fullName ??
    entity.name ??
    entity.email ??
    entity.internalName ??
    entity.code ??
    fallback;
  return String(value);
}

function identityFor(entity) {
  const id =
    typeof entity.id === "string" || typeof entity.id === "number"
      ? String(entity.id).trim()
      : "";
  if (id) return { value: id, verified: true };
  const fallback =
    entity.internalName ?? entity.externalName ?? entity.code ?? entity.email;
  return {
    value: fallback ? String(fallback).trim() : "unnamed",
    verified: false,
  };
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function normalizeEntity(
  entity,
  type,
  parentId,
  usedIds,
  diagnostics,
  fallback,
) {
  if (!isRecord(entity)) {
    throw new AccessTreeContractError(
      `Se recibió un nodo ${type} que no es un objeto.`,
    );
  }

  const identity = identityFor(entity);
  const baseId = `${type}:${parentId}:${identity.value}`;
  let nodeId = baseId;
  let duplicate = 1;
  while (usedIds.has(nodeId)) {
    duplicate += 1;
    nodeId = `${baseId}:duplicate-${duplicate}`;
  }
  usedIds.add(nodeId);

  if (!identity.verified) {
    diagnostics.push({
      type: "missing-id",
      entityType: type,
      nodeId,
      message: `El nodo ${type} no incluye un identificador; se usó una clave contextual.`,
    });
  }
  if (identity.verified && !isUuid(identity.value)) {
    diagnostics.push({
      type: "invalid-id",
      entityType: type,
      nodeId,
      message: `El identificador del nodo ${type} no tiene formato UUID.`,
    });
  }
  const hasName = [
    entity.externalName,
    entity.fullName,
    entity.name,
    entity.email,
    entity.internalName,
    entity.code,
  ].some(
    (value) => value !== undefined && value !== null && String(value).trim(),
  );
  if (!hasName) {
    diagnostics.push({
      type: "missing-name",
      entityType: type,
      nodeId,
      message: `El nodo ${type} no incluye un nombre visible.`,
    });
  }
  if (nodeId !== baseId) {
    diagnostics.push({
      type: "duplicate-id",
      entityType: type,
      nodeId,
      message: `Se encontró una identidad duplicada para ${type}.`,
    });
  }

  return {
    id: nodeId,
    entityId: identity.verified ? identity.value : null,
    type,
    label: displayName(entity, fallback),
    entity,
    parentId,
    children: [],
  };
}

function readCollection(entity, key, required, diagnostics, nodeId) {
  const value = entity[key];
  if (value === undefined || value === null) {
    if (required) {
      diagnostics.push({
        type: "missing-collection",
        entityType: key,
        nodeId,
        message: `La colección ${key} no está presente en la respuesta.`,
      });
    }
    return [];
  }
  if (!Array.isArray(value)) {
    throw new AccessTreeContractError(
      `La colección ${key} del nodo ${nodeId} no es un arreglo.`,
    );
  }
  return value;
}

function createGroup(parent, type, label, children) {
  return {
    id: `group:${type}:${parent.id}`,
    entityId: null,
    type: "group",
    groupType: type,
    label,
    entity: null,
    parentId: parent.id,
    children,
  };
}

export function normalizeAccessTree(response) {
  if (
    !isRecord(response) ||
    !isRecord(response.user) ||
    !Array.isArray(response.applications)
  ) {
    throw new AccessTreeContractError(
      "La respuesta del árbol no coincide con el contrato esperado (user y applications).",
    );
  }

  const diagnostics = [];
  const usedIds = new Set();
  const user = normalizeEntity(
    response.user,
    "user",
    "root",
    usedIds,
    diagnostics,
    "Usuario",
  );
  user.label = displayName(response.user, "Usuario");

  const applications = response.applications.map((application) => {
    const app = normalizeEntity(
      application,
      "application",
      user.id,
      usedIds,
      diagnostics,
      "Aplicación",
    );

    app.menus = readCollection(
      application,
      "menus",
      true,
      diagnostics,
      app.id,
    ).map((menu) => {
      if (!isRecord(menu)) {
        throw new AccessTreeContractError(
          `La colección menus del nodo ${app.id} contiene un elemento inválido.`,
        );
      }
      const items = readCollection(menu, "items", true, diagnostics, app.id);
      if (items.some((item) => !isRecord(item))) {
        throw new AccessTreeContractError(
          `La colección items del menú ${menu.id ?? "sin ID"} contiene un elemento inválido.`,
        );
      }
      return menu;
    });
    const roles = readCollection(
      application,
      COLLECTIONS.roles[0],
      true,
      diagnostics,
      app.id,
    ).map((role) =>
      normalizeEntity(role, "role", app.id, usedIds, diagnostics, "Rol"),
    );

    const modules = readCollection(
      application,
      COLLECTIONS.modules[0],
      true,
      diagnostics,
      app.id,
    ).map((module) => {
      const normalizedModule = normalizeEntity(
        module,
        "module",
        app.id,
        usedIds,
        diagnostics,
        "Módulo",
      );
      normalizedModule.children = readCollection(
        module,
        COLLECTIONS.resources[0],
        true,
        diagnostics,
        normalizedModule.id,
      ).map((resource) => {
        const normalizedResource = normalizeEntity(
          resource,
          "resource",
          normalizedModule.id,
          usedIds,
          diagnostics,
          "Recurso",
        );
        normalizedResource.children = readCollection(
          resource,
          COLLECTIONS.permissions[0],
          true,
          diagnostics,
          normalizedResource.id,
        ).map((permission) =>
          normalizeEntity(
            permission,
            "permission",
            normalizedResource.id,
            usedIds,
            diagnostics,
            "Permiso",
          ),
        );
        return normalizedResource;
      });
      return normalizedModule;
    });

    app.roles = roles;
    app.modules = modules;
    app.children = [
      createGroup(app, "roles", "Roles asignados", roles),
      createGroup(app, "effective-access", "Accesos efectivos", modules),
    ];
    return app;
  });

  user.children = applications;
  const model = { raw: response, user, applications, diagnostics };
  model.metrics = getAccessMetrics(model);
  return model;
}

function walk(nodes, callback) {
  nodes.forEach((node) => {
    callback(node);
    walk(node.children ?? [], callback);
  });
}

function uniqueKey(node) {
  if (node.entityId) return `${node.type}:${node.entityId}`;
  const entity = node.entity;
  const semanticIdentity =
    entity?.internalName ??
    entity?.code ??
    entity?.externalName ??
    entity?.name;
  return semanticIdentity
    ? `${node.type}:unidentified:${semanticIdentity}`
    : `${node.type}:${node.id}`;
}

export function getAccessMetrics(model, applicationId = "") {
  const applications = applicationId
    ? model.applications.filter(
        (application) => application.entityId === String(applicationId),
      )
    : model.applications;
  const entities = [];
  applications.forEach((application) => {
    walk([application], (node) => entities.push(node));
  });
  const countUnique = (type) =>
    new Set(entities.filter((node) => node.type === type).map(uniqueKey)).size;
  const permissions = entities.filter((node) => node.type === "permission");
  return {
    applications: applications.length,
    roles: countUnique("role"),
    modules: countUnique("module"),
    resources: countUnique("resource"),
    permissionAssignments: permissions.length,
    distinctPermissions: new Set(permissions.map(uniqueKey)).size,
  };
}

export function buildAccessTree(model, applicationId = "") {
  const applications = applicationId
    ? model.applications.filter(
        (application) => application.entityId === String(applicationId),
      )
    : model.applications;
  return {
    ...model.user,
    children: applications.map((application) => ({
      ...application,
      children: application.children.map((group) => ({
        ...group,
        children: group.children,
      })),
    })),
  };
}

export function buildAccessGraph(model, applicationId = "") {
  const applications = applicationId
    ? model.applications.filter(
        (application) => application.entityId === String(applicationId),
      )
    : model.applications;
  return {
    ...model.user,
    children: applications.map((application) => ({
      ...application,
      children: [...application.roles, ...application.modules],
    })),
  };
}

export function matchesAccessNode(node, query) {
  return matchesTreeNode(node, query, DISPLAY_FIELDS);
}

export function filterAccessTree(node, options = {}) {
  return filterTree(node, options, matchesAccessNode);
}

export function flattenAccessTree(root) {
  return flattenTree(root);
}

export function formatPermission(permission) {
  if (!permission) return "";
  return (
    [permission.code, permission.externalName].filter(Boolean).join(" · ") ||
    permission.internalName ||
    permission.id ||
    "Permiso"
  );
}

export function formatAccessTreeText(model, applicationId = "") {
  const applications = applicationId
    ? model.applications.filter(
        (application) => application.entityId === String(applicationId),
      )
    : model.applications;
  const lines = [
    `Usuario: ${model.user.label}`,
    `Correo: ${model.user.entity.email ?? "No disponible"}`,
    `ID: ${model.user.entityId ?? "No disponible"}`,
  ];

  applications.forEach((application) => {
    lines.push("", `Aplicación: ${application.label}`);
    lines.push(`Código: ${application.entity.code ?? "No disponible"}`);
    lines.push("  Roles asignados:");
    if (!application.roles.length) lines.push("    (sin roles)");
    application.roles.forEach((role) => {
      lines.push(
        `    - ${role.label}${role.entity.internalName ? ` (${role.entity.internalName})` : ""}`,
      );
    });
    lines.push("  Accesos efectivos:");
    if (!application.modules.length) lines.push("    (sin módulos)");
    application.modules.forEach((module) => {
      lines.push(`    - Módulo: ${module.label}`);
      if (!module.children.length) lines.push("      (sin recursos)");
      module.children.forEach((resource) => {
        lines.push(`      - Recurso: ${resource.label}`);
        if (!resource.children.length) lines.push("        (sin permisos)");
        resource.children.forEach((permission) => {
          lines.push(`        - ${formatPermission(permission.entity)}`);
        });
      });
    });
  });

  return lines.join("\n");
}

function pickContractFields(entity, fields) {
  const result = {};
  fields.forEach((field) => {
    if (entity?.[field] !== undefined) result[field] = entity[field];
  });
  return result;
}

function projectMenu(menu) {
  return {
    ...pickContractFields(menu, ["id", "icon", "name", "applicationId"]),
    items: Array.isArray(menu.items)
      ? menu.items.map((item) =>
          pickContractFields(item, ["id", "icon", "name", "route"]),
        )
      : [],
  };
}

export function buildAccessTreeExport(model, applicationId = "") {
  const applications = applicationId
    ? model.applications.filter(
        (application) => application.entityId === String(applicationId),
      )
    : model.applications;
  return {
    exportType: "normalized-access-tree",
    source: "GET /users/{id}/access-tree",
    user: pickContractFields(model.user.entity, ["id", "email", "fullName"]),
    applications: applications.map((application) => ({
      ...pickContractFields(application.entity, [
        "id",
        "code",
        "name",
        "description",
      ]),
      menus: application.menus.map(projectMenu),
      roles: application.roles.map((role) =>
        pickContractFields(role.entity, [
          "id",
          "externalName",
          "internalName",
          "applicationId",
        ]),
      ),
      modules: application.modules.map((module) => ({
        ...pickContractFields(module.entity, [
          "id",
          "externalName",
          "internalName",
        ]),
        resources: module.children.map((resource) => ({
          ...pickContractFields(resource.entity, [
            "id",
            "externalName",
            "internalName",
          ]),
          permissions: resource.children.map((permission) =>
            pickContractFields(permission.entity, [
              "id",
              "code",
              "externalName",
              "internalName",
            ]),
          ),
        })),
      })),
    })),
  };
}
