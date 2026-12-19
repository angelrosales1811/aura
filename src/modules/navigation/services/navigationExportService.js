import { apiRequest } from "../../../services/http/apiClient";

const JSON_COLLECTIONS = [
  "menus",
  "menuItems",
  "menuItemAssociations",
  "roleMenus",
];
const CSV_COLLECTIONS = ["data", "menuItemAssociations"];

export async function getNavigationExport(
  filters = {},
  { format, signal } = {},
) {
  if (format && format !== "csv") {
    throw new Error("Formato de exportación no admitido.");
  }
  const params = new URLSearchParams();
  if (format) params.set("format", format);
  for (const key of ["startDate", "endDate", "user_id"]) {
    if (filters[key]) params.set(key, filters[key]);
  }
  const query = params.toString();
  const response = await apiRequest(
    `/navigation/export${query ? `?${query}` : ""}`,
    { signal },
  );
  const collections = format === "csv" ? CSV_COLLECTIONS : JSON_COLLECTIONS;
  if (
    !response ||
    typeof response !== "object" ||
    Array.isArray(response) ||
    (format === "csv" && response.format !== "csv") ||
    collections.some(
      (key) =>
        !Array.isArray(response[key]) ||
        response[key].some(
          (row) => !row || typeof row !== "object" || Array.isArray(row),
        ),
    )
  ) {
    throw new Error(
      "El servidor devolvió un formato de exportación incompatible.",
    );
  }
  return response;
}
