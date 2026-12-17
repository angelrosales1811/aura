import { getRolesForApplication } from "../../administration/services/catalogServices";
import { apiRequest } from "../../../services/http/apiClient";
import { filterOptionsByApplication } from "../../../shared/utils/filterOptionsByApplication";

const pendingNavigationRequests = new Map();
const pendingRoleRequests = new Map();

function requireIdentifier(value, entity) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Selecciona un ${entity} válido antes de consultar.`);
  }
  return value.trim();
}

function requestNavigation(key, path) {
  if (pendingNavigationRequests.has(key)) {
    return pendingNavigationRequests.get(key);
  }

  const request = apiRequest(path).finally(() => {
    if (pendingNavigationRequests.get(key) === request) {
      pendingNavigationRequests.delete(key);
    }
  });
  pendingNavigationRequests.set(key, request);
  return request;
}

function requestRoles(applicationId) {
  const key = String(applicationId);
  if (pendingRoleRequests.has(key)) return pendingRoleRequests.get(key);

  const request = getRolesForApplication(applicationId)
    .then((roles) => filterOptionsByApplication(roles, applicationId))
    .finally(() => {
      if (pendingRoleRequests.get(key) === request) {
        pendingRoleRequests.delete(key);
      }
    });
  pendingRoleRequests.set(key, request);
  return request;
}

export const navigationSimulatorService = {
  getNavigationByUser(userId) {
    const id = requireIdentifier(userId, "usuario");
    return requestNavigation(
      `user:${id}`,
      `/navigation/user/${encodeURIComponent(id)}/menu`,
    );
  },

  getNavigationByRole(roleId) {
    const id = requireIdentifier(roleId, "rol");
    return requestNavigation(
      `role:${id}`,
      `/navigation/role/${encodeURIComponent(id)}/menu`,
    );
  },

  getRolesForApplication(applicationId) {
    const id = requireIdentifier(applicationId, "aplicación");
    return requestRoles(id);
  },
};
