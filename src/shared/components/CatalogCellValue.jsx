export function formatValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Si" : "No";
  if (Array.isArray(value)) return value.length ? JSON.stringify(value) : "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2) || "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

export function truncateValue(value, maxLength = 20) {
  const formatted = formatValue(value);
  const limit = Number.isInteger(Number(maxLength))
    ? Math.min(100, Math.max(4, Number(maxLength)))
    : 20;
  const characters = Array.from(formatted);
  if (characters.length <= limit) return formatted;
  return `${characters.slice(0, limit).join("")}...`;
}

export default function CatalogCellValue({
  value,
  formattedValue = formatValue(value),
  maxCharacters = 20,
  isIdentifier = false,
  alwaysOpen = false,
  onOpen,
}) {
  const truncated = truncateValue(formattedValue, maxCharacters);
  const canOpen =
    formattedValue !== "—" && (alwaysOpen || truncated !== formattedValue);
  return (
    <button
      type="button"
      className={`catalog-cell-value ${canOpen ? "catalog-cell-value--truncated" : ""} ${isIdentifier ? "catalog-uuid" : ""}`}
      disabled={!canOpen}
      onClick={() => canOpen && onOpen()}
      title={canOpen ? "Ver valor completo" : undefined}
    >
      {truncated}
    </button>
  );
}
