import { apiRequest } from "../../../services/http/apiClient";

export const navigationTreeServices = {
  getNavigationTree(userId) {
    if (!userId) throw new Error("No se pudo identificar el usuario.");
    return apiRequest(`/users/${encodeURIComponent(userId)}/menu-tree`);
  },
};
