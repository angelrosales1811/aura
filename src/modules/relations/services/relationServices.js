import { apiRequest, normalizeCollection } from "../../../services/http/apiClient";
import { readRelationIdentifier } from "../../../shared/utils/normalizeRelationRecord";
import { getMenuOrderChange, readMenuElementOrder } from "./menuElementOrder";

function createRelationService(path) {
  const parentPath = (parentId) => path.replace("{id}", encodeURIComponent(parentId));
  return {
    getAll(
      parentId,
      { signal, strict = false, showGlobalLoading = true } = {},
    ) {
      return apiRequest(`/${parentPath(parentId)}?includeInactive=true`, {
        signal,
        showGlobalLoading,
      }).then((data) => normalizeCollection(data, { strict }));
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
  async changeCode(roleId, selected, permissionId) {
    const identifiers = ["resource_id", "permission_id", "application_id"];
    const selectedIds = identifiers.map((field) => readRelationIdentifier(selected, field));
    if (!roleId || !selected?.id || selected.active !== true ||
        selectedIds.some((id) => !id) || !permissionId ||
        String(permissionId) === String(selectedIds[1])) {
      throw new Error("No se pudo identificar la relación o el nuevo permiso.");
    }

    const records = await rolePermissionsService.getAll(roleId);
    const activeRecords = [];
    for (const record of records) {
      if (record.active !== true && record.active !== false) {
        throw new Error("La matriz contiene una relación con estado desconocido.");
      }
      if (record.active === true) activeRecords.push(record);
    }
    const matches = activeRecords.filter((record) => String(record.id) === String(selected.id));
    if (matches.length !== 1 || identifiers.some((field, index) =>
      String(readRelationIdentifier(matches[0], field) ?? "") !== String(selectedIds[index]),
    )) {
      throw new Error("La relación cambió o ya no está activa. Actualice la tabla e inténtelo de nuevo.");
    }

    const seenResources = new Set();
    const permissions = activeRecords.map((record) => {
      const [resourceId, currentPermissionId, applicationId] =
        identifiers.map((field) => readRelationIdentifier(record, field));
      if (!resourceId || !currentPermissionId || !applicationId ||
          seenResources.has(String(resourceId))) {
        throw new Error("La matriz de permisos está incompleta o contiene recursos duplicados.");
      }
      seenResources.add(String(resourceId));
      return {
        resourceId,
        permissionId: String(record.id) === String(selected.id) ? permissionId : currentPermissionId,
        applicationId,
      };
    });
    return rolePermissionsService.update(roleId, { permissions });
  },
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
  async changeOrder(menuId, selected, newOrder, expectedConflictId) {
    if (!menuId) throw new Error("No se pudo identificar el menú.");
    const data = await apiRequest(
      `/navigation/menus/${encodeURIComponent(menuId)}/items?includeInactive=true`,
    );
    const records = normalizeCollection(data);
    const { itemId, previousOrder, conflict } = getMenuOrderChange(records, selected, newOrder);
    if (String(conflict?.id ?? "") !== String(expectedConflictId ?? "")) {
      throw new Error("El orden cambió. Actualice la tabla e inténtelo de nuevo.");
    }
    if (!conflict) {
      return menuElementsService.update(menuId, itemId, { display_order: newOrder });
    }
    const ids = new Set();
    const orders = new Set();
    const items = records.filter((record) => record.active === true).map((record) => {
      const id = readRelationIdentifier(record, "menu_item_id");
      const order = readMenuElementOrder(record);
      if (ids.has(String(id)) || orders.has(order)) {
        throw new Error("Las relaciones activas contienen elementos u órdenes duplicados.");
      }
      ids.add(String(id));
      orders.add(order);
      return {
        menu_item_id: id,
        display_order: String(record.id) === String(selected.id)
          ? newOrder
          : String(record.id) === String(conflict.id) ? previousOrder : order,
      };
    });
    return menuElementsService.replace(menuId, { items });
  },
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
