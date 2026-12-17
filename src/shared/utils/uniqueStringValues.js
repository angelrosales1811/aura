export function uniqueStringValues(records, selectValue) {
  return [
    ...new Set(
      records
        .map(selectValue)
        .filter((value) => typeof value === "string" && value.trim()),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));
}
