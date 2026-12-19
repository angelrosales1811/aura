import { apiRequest } from "../../../services/http/apiClient";
import { normalizeAuditPage } from "../../../shared/utils/auditModel";
import { collectPaginatedRecords } from "../../../shared/utils/collectPaginatedRecords";

export function getNavigationHistory(
  { page, limit, action = "", user_id, startDate, endDate },
  signal,
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (action.trim()) params.set("action", action.trim());
  if (user_id) params.set("user_id", user_id);
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  return apiRequest(`/navigation/history?${params.toString()}`, { signal });
}

export function loadNavigationHistory(filters, signal, onProgress) {
  return collectPaginatedRecords({
    signal,
    getId: (event) => event.id,
    loadPage: async (query, pageSignal) =>
      normalizeAuditPage(
        await getNavigationHistory({ ...query, ...filters }, pageSignal),
      ),
    onProgress,
  });
}
