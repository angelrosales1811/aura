import { apiRequest, normalizeCollection } from "../../../services/http/apiClient";

function createRelationService(path) {
  const parentPath = (parentId) => path.replace("{id}", encodeURIComponent(parentId));
  return {
    getAll(parentId) {
      return apiRequest(`/${parentPath(parentId)}?includeInactive=true`)
        .then(normalizeCollection);
    },
    create(parentId, payload) {
      return apiRequest(`/${parentPath(parentId)}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    update(parentId, payload) {
      return apiRequest(`/${parentPath(parentId)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    updateStatus(parentId, relationId, active) {
      return apiRequest(`/${parentPath(parentId)}/${encodeURIComponent(relationId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
    },
  };
}

export const rolePermissionsService = createRelationService("roles/{id}/permissions");
export const roleMenusService = createRelationService("roles/{id}/menus");
export const roleModulesService = createRelationService("roles/{id}/modules");
export const moduleResourcesService = createRelationService("modules/{id}/resources");

export const userRolesService = createRelationService("users/{id}/roles");

export const menuElementsService = {
  getAll(menuId) {
    return apiRequest(`/navigation/menus/${encodeURIComponent(menuId)}/items`)
      .then(normalizeCollection);
  },
  create(menuId, payload) {
    return apiRequest("/navigation/menu-menu-items", {
      method: "POST",
      body: JSON.stringify({ ...payload, menu_id: menuId }),
    });
  },
  update(menuId, menuItemId, payload) {
    return apiRequest(`/navigation/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(menuItemId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  replace(menuId, payload) {
    return apiRequest(`/navigation/menus/${encodeURIComponent(menuId)}/items`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  updateStatus(menuId, menuItemId, active) {
    return apiRequest(`/navigation/menus/${encodeURIComponent(menuId)}/items/${encodeURIComponent(menuItemId)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ active }),
    });
  },
};
