export function getFullValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString();
    }
    return value;
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function compareValues(left, right) {
  if (typeof left === "number" && typeof right === "number")
    return left - right;
  if (typeof left === "boolean" && typeof right === "boolean")
    return Number(left) - Number(right);
  const leftDate =
    typeof left === "string" && /^\d{4}-\d{2}-\d{2}/.test(left)
      ? Date.parse(left)
      : NaN;
  const rightDate =
    typeof right === "string" && /^\d{4}-\d{2}-\d{2}/.test(right)
      ? Date.parse(right)
      : NaN;
  if (Number.isFinite(leftDate) && Number.isFinite(rightDate))
    return leftDate - rightDate;
  return getFullValue(left).localeCompare(getFullValue(right), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export function nextCatalogSort(sorts, column) {
  const index = sorts.findIndex((sort) => sort.column === column);
  if (index === -1) return [...sorts, { column, direction: "asc" }];
  if (sorts[index].direction === "asc")
    return sorts.map((sort, i) =>
      i === index ? { ...sort, direction: "desc" } : sort,
    );
  return sorts.filter((sort) => sort.column !== column);
}

export function sortCatalogRows(
  rows,
  sorts,
  getValue = (row, column) => row[column],
) {
  if (sorts.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const sort of sorts) {
      const left = getValue(a, sort.column);
      const right = getValue(b, sort.column);
      if (left == null && right == null) continue;
      if (left == null) return 1;
      if (right == null) return -1;
      const compared = compareValues(left, right);
      if (compared !== 0)
        return sort.direction === "asc" ? compared : -compared;
    }
    return 0;
  });
}
