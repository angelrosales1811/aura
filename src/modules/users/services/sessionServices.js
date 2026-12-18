import { apiRequest } from "../../../services/http/apiClient";
import { toUtcDayRange, validateDateRange } from "../../../shared/utils/dateRange";

function withDateRange(path, dates = {}) {
  const error = validateDateRange(dates);
  if (error) throw new Error(error);
  const params = new URLSearchParams(toUtcDayRange(dates));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function readSessions(path, dates) {
  return apiRequest(withDateRange(path, dates)).then((data) => {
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
  getAll: (dates) => readSessions("/sessions", dates),
  getActive: (dates) => readSessions("/sessions/active", dates),
  getMine: (dates) => readSessions("/sessions/me", dates),
  async getStats(dates) {
    const data = await apiRequest(withDateRange("/sessions/stats", dates));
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
