import { apiRequest } from "../../../services/http/apiClient";

export function getNavigationHistory({ page, limit, action }, signal) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (action.trim()) params.set("action", action.trim());
  return apiRequest(`/navigation/history?${params.toString()}`, { signal });
}
