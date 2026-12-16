import { apiRequest } from "../../../services/http/apiClient";

function readSessions(path) {
  return apiRequest(path).then((data) => {
    if (!Array.isArray(data)) {
      throw new Error("La API devolvió un listado de sesiones inválido.");
    }
    return data;
  });
}

export const sessionServices = {
  getAll: () => readSessions("/sessions"),
  getActive: () => readSessions("/sessions/active"),
  getMine: () => readSessions("/sessions/me"),
  async getStats() {
    const data = await apiRequest("/sessions/stats");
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
