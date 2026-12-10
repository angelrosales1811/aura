import { apiRequest, normalizeCollection } from "../../../services/http/apiClient";

function createCatalogService(resource) {
  return {
    getAll(params = {}) {
      const search = new URLSearchParams({ includeInactive: "true", ...params });
      return apiRequest(`/${resource}?${search.toString()}`).then(normalizeCollection);
    },
    getById(id) {
      return apiRequest(`/${resource}/${encodeURIComponent(id)}`);
    },
    create(payload) {
      return apiRequest(`/${resource}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    update(id, payload) {
      return apiRequest(`/${resource}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    updateStatus(id, active) {
      return apiRequest(`/${resource}/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
    },
  };
}

export const applicationsService = createCatalogService("applications");
export const rolesService = createCatalogService("roles");
export const modulesService = createCatalogService("modules");
export const resourcesService = createCatalogService("resources");
export const permissionsService = createCatalogService("permissions");

export function getRolesForApplication(applicationId) {
  return rolesService.getAll({
    includeInactive: "true",
    applicationId,
  });
}

export const catalogServices = {
  applications: applicationsService,
  roles: rolesService,
  modules: modulesService,
  resources: resourcesService,
  permissions: permissionsService,
};
