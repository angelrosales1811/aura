import { compareObjects } from "../../../shared/utils/auditComparison.js";

const ACTIONS = {
  CREATE: ["Creación", "modification"],
  UPDATE: ["Actualización", "modification"],
  ACTIVATE: ["Activación", "modification"],
  DEACTIVATE: ["Desactivación", "modification"],
  BULK_REPLACE_MENU_MENU_ITEMS: [
    "Reemplazo de elementos del menú",
    "modification",
  ],
  SIMULATE_USER_MENU: ["Simulación por usuario", "simulation"],
  SIMULATE_ROLE_MENU: ["Simulación por rol", "simulation"],
};

const METADATA = [
  "created_at",
  "created_by",
  "updated_at",
  "updated_by",
  "ip_creation",
  "ip_update",
];

export function describeNavigationAction(action) {
  const [label, category] = ACTIONS[action] ?? [action, "other"];
  return { label, category };
}

export function simulationSubject(event) {
  const values = event.newValues;
  if (!values || typeof values !== "object" || Array.isArray(values))
    return null;
  if (event.action === "SIMULATE_USER_MENU")
    return { type: "Usuario", id: values.simulatedUserId ?? null };
  if (event.action === "SIMULATE_ROLE_MENU")
    return { type: "Rol", id: values.simulatedRoleId ?? null };
  return null;
}

export function compareNavigationAudit(event) {
  return compareObjects(event.oldValues, event.newValues, {
    metadataFields: METADATA,
    keySelector:
      event.entityName === "menu_menu_item" &&
      event.action === "BULK_REPLACE_MENU_MENU_ITEMS" &&
      Array.isArray(event.oldValues) &&
      Array.isArray(event.newValues)
        ? (item) => (item && typeof item === "object" ? item.menuItemId : null)
        : undefined,
  });
}

export function auditTransition(event) {
  const before = event.oldValues?.active;
  const after = event.newValues?.active;
  if (
    typeof before !== "boolean" ||
    typeof after !== "boolean" ||
    before === after
  ) {
    return "Transición no disponible";
  }
  return `${before ? "Activo" : "Inactivo"} → ${after ? "Activo" : "Inactivo"}`;
}

export function sortAuditTimeline(events, ascending = false) {
  return [...events].sort((a, b) => {
    const aTime = Date.parse(a.createdAt);
    const bTime = Date.parse(b.createdAt);
    if (!Number.isFinite(aTime)) return Number.isFinite(bTime) ? 1 : 0;
    if (!Number.isFinite(bTime)) return -1;
    return ascending ? aTime - bTime : bTime - aTime;
  });
}

export function navigationAuditMetrics(events) {
  return {
    modifications: events.filter(
      (event) =>
        describeNavigationAction(event.action).category === "modification",
    ).length,
    simulations: events.filter(
      (event) =>
        describeNavigationAction(event.action).category === "simulation",
    ).length,
    success: events.filter((event) => event.success).length,
    failed: events.filter((event) => !event.success).length,
    entities: new Set(events.map((event) => event.entityName).filter(Boolean))
      .size,
    userSimulations: events.filter(
      (event) => event.action === "SIMULATE_USER_MENU",
    ).length,
    roleSimulations: events.filter(
      (event) => event.action === "SIMULATE_ROLE_MENU",
    ).length,
  };
}
