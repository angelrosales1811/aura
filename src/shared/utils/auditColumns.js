import { TABLE_AUDIT_COLUMN_GROUPS } from "../config/tableColumns.config.js";

const normalizeKey = (key) =>
  key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

const [createdBy, createdAt, ipCreation] = TABLE_AUDIT_COLUMN_GROUPS.creation;
const [updatedBy, updatedAt, ipUpdate] = TABLE_AUDIT_COLUMN_GROUPS.update;
const auditOrder = [
  createdBy,
  ipCreation,
  updatedBy,
  ipUpdate,
  createdAt,
  updatedAt,
];
const auditPositions = new Map(
  auditOrder.map((key, index) => [normalizeKey(key), index]),
);
const auditDates = new Set([createdAt, updatedAt].map(normalizeKey));

export function splitAuditColumns(columns) {
  const regular = [];
  const audit = [];

  for (const column of columns) {
    if (auditPositions.has(normalizeKey(column.key))) {
      audit.push(column);
    } else {
      regular.push(column);
    }
  }

  audit.sort(
    (left, right) =>
      auditPositions.get(normalizeKey(left.key)) -
      auditPositions.get(normalizeKey(right.key)),
  );
  return { regular, audit };
}

export function isAuditDateColumn(key) {
  return auditDates.has(normalizeKey(key));
}
