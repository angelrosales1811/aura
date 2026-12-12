import { normalizePropertyName } from "./normalizeTableColumns.js";

export function getGridColumnSpan(field, spans) {
  return spans.get(normalizePropertyName(field)) ?? 1;
}
