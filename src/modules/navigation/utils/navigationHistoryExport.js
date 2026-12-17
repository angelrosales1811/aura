import {
  HISTORY_COLUMNS,
  HISTORY_COLUMN_KEYS,
  navigationHistoryValues,
} from "./navigationHistoryColumns";

export function navigationHistoryExportRows(
  events,
  applications,
  users,
  visibleColumns = HISTORY_COLUMN_KEYS,
) {
  const columns = HISTORY_COLUMNS.filter(({ key }) =>
    visibleColumns.includes(key),
  );
  return [
    columns.map(({ label }) => label),
    ...events.map((event) => {
      const values = navigationHistoryValues(event, applications, users);
      return columns.map(({ key }) => values[key]);
    }),
  ];
}
