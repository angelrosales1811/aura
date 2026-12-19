import { apiRequest, normalizeCollection } from "../../../services/http/apiClient";

function createCatalogService(resource, statusKey = "active") {
  return {
    getAll(
      params = {},
      { signal, strict = false, showGlobalLoading = true } = {},
    ) {
      const search = new URLSearchParams({ includeInactive: "true", ...params });
      return apiRequest(`/${resource}?${search.toString()}`, {
        signal,
        showGlobalLoading,
      }).then((data) => normalizeCollection(data, { strict }));
    },
    getById(id, { signal, showGlobalLoading = true } = {}) {
      return apiRequest(`/${resource}/${encodeURIComponent(id)}`, {
        signal,
        showGlobalLoading,
      });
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
        body: JSON.stringify({ [statusKey]: active }),
      });
    },
  };
}

export const applicationsService = createCatalogService("applications");
export const rolesService = createCatalogService("roles");
export const modulesService = createCatalogService("modules");
export const resourcesService = createCatalogService("resources");
export const permissionsService = createCatalogService("permissions");
export const usersService = createCatalogService("users", "status");
export const menusService = createCatalogService("navigation/menus");
export const menuItemsService = createCatalogService("navigation/menu-items");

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
  users: usersService,
  menus: menusService,
  "menu-items": menuItemsService,
};
