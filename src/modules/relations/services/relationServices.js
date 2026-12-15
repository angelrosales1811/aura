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

export const rolePermissionsService = {
  ...createRelationService("roles/{id}/permissions"),
  getDetails(roleId, permissionId, { resourceId } = {}) {
    if (!resourceId) {
      throw new Error("No se pudo identificar el recurso asociado.");
    }
    const query = new URLSearchParams({ resourceId });
    return apiRequest(
      `/roles/${encodeURIComponent(roleId)}/permissions/${encodeURIComponent(permissionId)}?${query}`,
    );
  },
};
export const roleMenusService = {
  ...createRelationService("roles/{id}/menus"),
  getDetails(roleId, menuId) {
    return apiRequest(
      `/roles/${encodeURIComponent(roleId)}/menus/${encodeURIComponent(menuId)}`,
    );
  },
};
export const roleModulesService = {
  ...createRelationService("roles/{id}/modules"),
  getDetails(roleId, moduleId) {
    return apiRequest(
      `/roles/${encodeURIComponent(roleId)}/modules/${encodeURIComponent(moduleId)}`,
    );
  },
};
export const moduleResourcesService = {
  ...createRelationService("modules/{id}/resources"),
  getDetails(moduleId, resourceId) {
    return apiRequest(
      `/modules/${encodeURIComponent(moduleId)}/resources/${encodeURIComponent(resourceId)}`,
    );
  },
};

export const userRolesService = {
  ...createRelationService("users/{id}/roles"),
  getDetails(userId, roleId) {
    return apiRequest(
      `/users/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
    );
  },
};

export const menuElementsService = {
  getDetails(menuId, menuItemId) {
    return apiRequest(
      `/menus/${encodeURIComponent(menuId)}/menuItems/${encodeURIComponent(menuItemId)}`,
    );
  },
  getAll(menuId) {
    const basePath = `/navigation/menus/${encodeURIComponent(menuId)}/items`;
    const relationKey = (record) =>
      record?.menuItemId ?? record?.menu_item_id ?? record?.id;
    // El listado por defecto solo devuelve activos; se piden tambien los inactivos para permitir reactivarlos.
    return Promise.all([
      apiRequest(`${basePath}?includeInactive=true`).then(normalizeCollection),
      apiRequest(`${basePath}?active=false`)
        .then(normalizeCollection)
        .catch(() => []),
    ]).then(([all, inactive]) => {
      const seen = new Set(all.map(relationKey));
      return [...all, ...inactive.filter((record) => !seen.has(relationKey(record)))];
    });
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
