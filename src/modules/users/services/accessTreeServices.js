import { apiRequest } from "../../../services/http/apiClient";

export const accessTreeServices = {
  getAccessTree(userId) {
    if (!userId) throw new Error("No se pudo identificar el usuario.");
    return apiRequest(`/users/${encodeURIComponent(userId)}/access-tree`);
  },
};
