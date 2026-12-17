import { formatDateTime } from "../../../shared/utils/formatDateTime";
import { describeNavigationAction } from "./navigationHistoryModel";

export const HISTORY_COLUMNS = [
  { key: "id", label: "ID" },
  { key: "createdAt", label: "Fecha" },
  { key: "action", label: "Acción" },
  { key: "entityName", label: "Entidad" },
  { key: "recordId", label: "Registro" },
  { key: "userId", label: "Usuario ejecutor" },
  { key: "applicationId", label: "Aplicación" },
  { key: "success", label: "Resultado" },
];

export const HISTORY_COLUMN_KEYS = HISTORY_COLUMNS.map((column) => column.key);
export const DEFAULT_HISTORY_COLUMNS = HISTORY_COLUMN_KEYS.filter(
  (key) => !["recordId", "userId", "applicationId"].includes(key),
);

function identifier(items, id) {
  if (id == null || id === "") return "—";
  const item = items.find((entry) => String(entry.id) === String(id));
  const name = item?.name ?? item?.fullName;
  return name ? `${name} (${id})` : String(id);
}

export function navigationHistorySortValue(event, column, applications, users) {
  if (column === "action") return describeNavigationAction(event.action).label;
  if (column === "userId")
    return event.userId == null ? null : identifier(users, event.userId);
  if (column === "applicationId")
    return event.applicationId == null
      ? null
      : identifier(applications, event.applicationId);
  return event[column];
}

export function navigationHistoryValues(event, applications, users) {
  return {
    id: String(event.id),
    createdAt: formatDateTime(event.createdAt),
    action: describeNavigationAction(event.action).label,
    entityName: event.entityName ?? "—",
    recordId: event.recordId ?? "—",
    userId: identifier(users, event.userId),
    applicationId: identifier(applications, event.applicationId),
    success: event.success ? "Exitoso" : "Fallido",
  };
}

export function filterHistoryEvents(
  events,
  { action, search, result },
  applications,
  users,
) {
  const query = search.trim().toLocaleLowerCase();
  return events.filter((event) => {
    if (action && event.action !== action) return false;
    if (result !== "all" && String(event.success) !== result) return false;
    if (!query) return true;
    const values = navigationHistoryValues(event, applications, users);
    return [...Object.values(values), event.action].some((value) =>
      String(value).toLocaleLowerCase().includes(query),
    );
  });
}
