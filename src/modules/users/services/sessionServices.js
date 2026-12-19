import { apiRequest } from "../../../services/http/apiClient";
import { toUtcDayRange, validateDateRange } from "../../../shared/utils/dateRange";

function withFilters(path, filters = {}) {
  const error = validateDateRange(filters);
  if (error) throw new Error(error);
  const params = new URLSearchParams(toUtcDayRange(filters));
  if (filters.application_id) params.set("application_id", filters.application_id);
  if (filters.user_id) params.set("user_id", filters.user_id);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function readSessions(path, filters) {
  return apiRequest(withFilters(path, filters)).then((data) => {
    if (!Array.isArray(data)) {
      throw new Error("La API devolvió un listado de sesiones inválido.");
    }
    const now = Date.now();
    return data.map((record) => {
      if (!record || typeof record !== "object" || Array.isArray(record)) return record;
      const start = record.login_at ? Date.parse(record.login_at) : NaN;
      const end = record.logout_at === null ? now : Date.parse(record.logout_at);
      const duration = Number.isFinite(start) && Number.isFinite(end) && end >= start
        ? end - start
        : null;
      return {
        id: null, user_id: null, user_email: null, login_at: null,
        logout_at: null, user_agent: null, active: null, ip: null,
        ...record, duration,
      };
    });
  });
}

export const sessionServices = {
  getAll: (filters) => readSessions("/sessions", filters),
  getActive: (filters) => readSessions("/sessions/active", filters),
  getMine: (filters) => readSessions("/sessions/me", filters),
  async getStats(filters) {
    const data = await apiRequest(withFilters("/sessions/stats", filters));
    if (
      !data ||
      typeof data !== "object" ||
      !["total", "active", "inactive"].every(
        (key) => Number.isSafeInteger(data[key]) && data[key] >= 0,
      )
    ) {
      throw new Error("La API devolvió estadísticas de sesiones inválidas.");
    }
    return data;
  },
  getById(id) {
    return apiRequest(`/sessions/${encodeURIComponent(id)}`);
  },
  async revoke(id) {
    const result = await apiRequest(`/sessions/${encodeURIComponent(id)}/revoke`, {
      method: "PATCH",
    });
    if (result?.success !== true) {
      throw new Error("La API no confirmó la revocación de la sesión.");
    }
    return result;
  },
};

export function getSessionRevokeDisabledReason(record, currentSessionId) {
  if (!record?.id || !currentSessionId) {
    return "No se puede identificar la sesión actual o la sesión seleccionada";
  }
  if (String(record.id).toLowerCase() === String(currentSessionId).toLowerCase()) {
    return "No puedes revocar tu sesión actual";
  }
  if (record.active !== true) return "La sesión no está activa";
  return "";
}
