import { normalizePropertyName } from "./normalizeTableColumns.js";

function distributeFields(fields) {
  if (fields.length <= 4) return fields.length ? [fields] : [];

  const rowCount = Math.ceil(fields.length / 3);
  const baseSize = Math.floor(fields.length / rowCount);
  const largerRows = fields.length % rowCount;
  const rows = [];
  let start = 0;

  for (let index = 0; index < rowCount; index += 1) {
    const size = baseSize + (index < largerRows ? 1 : 0);
    rows.push(fields.slice(start, start + size));
    start += size;
  }
  return rows;
}

export function layoutViewFields(
  fields,
  { firstRowFilled = false, getSpan = () => 1 } = {},
) {
  const firstRow = [];
  let index = 0;
  let usedColumns = 0;

  if (!firstRowFilled) {
    while (index < fields.length) {
      const span = getSpan(fields[index].key);
      if (usedColumns + span > 4) break;
      firstRow.push(fields[index]);
      usedColumns += span;
      index += 1;
      if (usedColumns === 4) break;
    }
  }

  const rows = [];
  let regularFields = [];
  for (const field of fields.slice(index)) {
    if (normalizePropertyName(field.key) === "description") {
      rows.push(...distributeFields(regularFields), [field]);
      regularFields = [];
    } else {
      regularFields.push(field);
    }
  }
  rows.push(...distributeFields(regularFields));

  return { firstRow, rows };
}
