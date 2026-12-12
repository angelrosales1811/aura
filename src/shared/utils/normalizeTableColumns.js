import {
  TABLE_AUDIT_COLUMN_GROUPS,
  TABLE_COLUMN_LABELS,
  TABLE_DEFAULT_DATE_COLUMNS,
  TABLE_DEFAULT_HIDDEN_COLUMNS,
  TABLE_EXTERNAL_NAME_ORDER,
  TABLE_FOREIGN_KEY_COLUMNS,
  TABLE_SENSITIVE_COLUMN_PATTERN,
} from "../config/tableColumns.config.js";
import { formatDateTime } from "./formatDateTime.js";

const knownForeignKeyOrder = new Map(
  TABLE_FOREIGN_KEY_COLUMNS.map((column, index) => [column, index]),
);
const externalNameOrder = new Map(
  TABLE_EXTERNAL_NAME_ORDER.map((name, index) => [name, index]),
);
const creationAuditOrder = new Map(
  TABLE_AUDIT_COLUMN_GROUPS.creation.map((column, index) => [
    normalizePropertyName(column),
    index,
  ]),
);
const updateAuditOrder = new Map(
  TABLE_AUDIT_COLUMN_GROUPS.update.map((column, index) => [
    normalizePropertyName(column),
    index,
  ]),
);
const defaultHiddenColumns = new Set(TABLE_DEFAULT_HIDDEN_COLUMNS);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizePropertyName(column) {
  return column.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function prioritizeTableColumns(columns, keys) {
  const priorityGroups = new Map(
    keys.map((key) => [normalizePropertyName(key), []]),
  );
  const remaining = [];

  for (const column of columns) {
    const group = priorityGroups.get(normalizePropertyName(column.key));
    (group ?? remaining).push(column);
  }
  return [...[...priorityGroups.values()].flat(), ...remaining];
}

export function groupTableColumns(columns, keys) {
  const grouped = keys.map((key) =>
    columns.find(
      (column) => normalizePropertyName(column.key) === normalizePropertyName(key),
    ),
  );
  if (grouped.some((column) => !column)) {
    return { grouped: [], remaining: columns };
  }
  const groupedSet = new Set(grouped);
  return {
    grouped,
    remaining: columns.filter((column) => !groupedSet.has(column)),
  };
}

export function groupFirstMatchingTableColumns(columns, groups) {
  for (const keys of groups) {
    const result = groupTableColumns(columns, keys);
    if (result.grouped.length > 0) return result;
  }
  return { grouped: [], remaining: columns };
}

export function isSensitiveTableColumn(column) {
  return TABLE_SENSITIVE_COLUMN_PATTERN.test(normalizePropertyName(column));
}

function genericColumnLabel(column) {
  return column
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getExternalNameLabel(column) {
  const normalized = normalizePropertyName(column);
  const match = normalized.match(/^external_name_(.+)$/);
  if (!match) return null;

  const knownLabels = {
    item: "Nombre del elemento",
    application: "Nombre de aplicación",
    role: "Nombre de rol",
    module: "Nombre de módulo",
    resource: "Nombre de recurso",
    permission: "Nombre de permiso",
    user: "Nombre de usuario",
    menu: "Nombre de menú",
  };
  return knownLabels[match[1]] ?? null;
}

function getColumnGroup(column, foreignKeys) {
  const normalized = normalizePropertyName(column);
  if (column === "id") return 0;
  if (
    creationAuditOrder.has(column) ||
    TABLE_AUDIT_COLUMN_GROUPS.creation.some(
      (key) => normalizePropertyName(key) === normalized,
    )
  ) return 7;
  if (
    updateAuditOrder.has(column) ||
    TABLE_AUDIT_COLUMN_GROUPS.update.some(
      (key) => normalizePropertyName(key) === normalized,
    )
  ) return 8;
  if (foreignKeys.has(column)) return 1;
  if (normalized === "internal_name" || normalized.startsWith("internal_name_")) {
    return 2;
  }
  if (normalized === "external_name") return 3;
  if (normalized.startsWith("external_name_")) return 4;
  if (column === "active") return 5;
  return 6;
}

function defaultColumnVisibility(column, group, config) {
  if ((config.hiddenColumns ?? []).includes(column)) return false;
  if ((config.visibleColumns ?? []).includes(column)) return true;
  if (Array.isArray(config.defaultColumns)) {
    return config.defaultColumns.includes(column);
  }
  if (
    defaultHiddenColumns.has(column) ||
    group === 1 ||
    group === 2 ||
    group >= 7
  ) return false;
  return true;
}

function compareColumns(left, right, order, foreignKeys) {
  const leftExplicit = order.indexOf(left);
  const rightExplicit = order.indexOf(right);
  if (leftExplicit !== rightExplicit) {
    if (leftExplicit === -1) return 1;
    if (rightExplicit === -1) return -1;
    return leftExplicit - rightExplicit;
  }

  const leftGroup = getColumnGroup(left, foreignKeys);
  const rightGroup = getColumnGroup(right, foreignKeys);
  if (leftGroup !== rightGroup) return leftGroup - rightGroup;

  if (leftGroup === 1) {
    return (
      (knownForeignKeyOrder.get(left) ?? Number.MAX_SAFE_INTEGER) -
        (knownForeignKeyOrder.get(right) ?? Number.MAX_SAFE_INTEGER) ||
      left.localeCompare(right)
    );
  }
  if (leftGroup === 4) {
    const leftSuffix = normalizePropertyName(left).replace(/^external_name_/, "");
    const rightSuffix = normalizePropertyName(right).replace(/^external_name_/, "");
    return (
      (externalNameOrder.get(leftSuffix) ?? Number.MAX_SAFE_INTEGER) -
        (externalNameOrder.get(rightSuffix) ?? Number.MAX_SAFE_INTEGER) ||
      left.localeCompare(right)
    );
  }
  if (leftGroup === 7) {
    return (
      (creationAuditOrder.get(normalizePropertyName(left)) ??
        Number.MAX_SAFE_INTEGER) -
        (creationAuditOrder.get(normalizePropertyName(right)) ??
          Number.MAX_SAFE_INTEGER) ||
      left.localeCompare(right)
    );
  }
  if (leftGroup === 8) {
    return (
      (updateAuditOrder.get(normalizePropertyName(left)) ??
        Number.MAX_SAFE_INTEGER) -
        (updateAuditOrder.get(normalizePropertyName(right)) ??
          Number.MAX_SAFE_INTEGER) ||
      left.localeCompare(right)
    );
  }
  return left.localeCompare(right, undefined, { sensitivity: "base" });
}

export function resolveTableColumnLabel(column, config = {}) {
  return (
    config.labels?.[column] ??
    TABLE_COLUMN_LABELS[column] ??
    getExternalNameLabel(column) ??
    genericColumnLabel(column)
  );
}

export function normalizeTableColumns(records, config = {}) {
  const rows = Array.isArray(records) ? records.filter(isRecord) : [];
  const columns = new Set(rows.flatMap((row) => Object.keys(row)));
  const safeColumns = [...columns].filter(
    (column) =>
      typeof column === "string" && !isSensitiveTableColumn(column),
  );
  const foreignKeys = new Set([
    ...TABLE_FOREIGN_KEY_COLUMNS,
    ...(config.foreignKeys ?? []),
  ]);
  const explicitOrder = Array.isArray(config.order) ? config.order : [];
  const dateColumns = new Set([
    ...TABLE_DEFAULT_DATE_COLUMNS,
    ...(config.dateColumns ?? []),
  ]);
  const metadata = safeColumns
    .map((key) => {
      const group = getColumnGroup(key, foreignKeys);
      const formatter =
        config.formatters?.[key] ??
        (dateColumns.has(key) ? formatDateTime : null);
      return {
        key,
        label: resolveTableColumnLabel(key, config),
        group,
        defaultVisible: defaultColumnVisibility(key, group, config),
        formatter,
      };
    })
    .sort((left, right) =>
      compareColumns(left.key, right.key, explicitOrder, foreignKeys),
    );

  if (
    !Array.isArray(config.defaultColumns) &&
    metadata.length > 0 &&
    !metadata.some((column) => column.defaultVisible)
  ) {
    return metadata.map((column) => ({ ...column, defaultVisible: true }));
  }
  return metadata;
}

export function formatTableColumnValue(value, column) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof column?.formatter === "function") {
    const formatted = column.formatter(value);
    if (formatted === null || formatted === undefined || formatted === "") {
      return "—";
    }
    if (typeof formatted === "object") return JSON.stringify(formatted);
    return String(formatted);
  }
  if (typeof value === "boolean") return value ? "Si" : "No";
  if (Array.isArray(value)) return value.length ? JSON.stringify(value) : "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2) || "—";
  return String(value);
}
