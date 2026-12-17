const SENSITIVE_FIELD =
  /token|password|contrase|secret|authorization|credential/i;

export function redactAuditExport(value) {
  if (Array.isArray(value)) return value.map(redactAuditExport);
  if (!value || typeof value !== "object") return value;
  const sensitiveDifference =
    (typeof value.field === "string" && SENSITIVE_FIELD.test(value.field)) ||
    (typeof value.path === "string" && SENSITIVE_FIELD.test(value.path));
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_FIELD.test(key) ||
      (sensitiveDifference && (key === "oldValue" || key === "newValue"))
        ? "[REDACTADO]"
        : redactAuditExport(entry),
    ]),
  );
}
