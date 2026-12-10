function relationId(record, relationType) {
  if (relationType === "role-permissions") {
    return record.resourceId ?? record.resource_id ?? record.resource?.id;
  }
  if (relationType === "role-menus") {
    return record.menuId ?? record.menu_id ?? record.menu?.id;
  }
  if (relationType === "role-modules") {
    return record.moduleId ?? record.module_id ?? record.module?.id;
  }
  if (relationType === "user-roles") {
    return record.roleId ?? record.role_id ?? record.role?.id;
  }
  if (relationType === "menu-elements") {
    return record.menuItemId ?? record.menu_item_id ?? record.menuItem?.id;
  }
  return record.resourceId ?? record.resource_id ?? record.resource?.id;
}

export function normalizeRelationRecord(record, relationType) {
  const id = relationId(record, relationType);
  const normalized = {
    ...record,
    id: id ?? record.id,
    active: record.active !== false,
  };

  if (!["role-permissions", "menu-elements"].includes(relationType)) {
    const display = record.menu ?? record.module ?? record.resource ?? record.permission ?? {};
    const role = record.role ?? {};
    const menuItem = record.menuItem ?? {};

    normalized.external_name = record.external_name ?? record.externalName ??
      record.external_name_item ?? display.external_name ?? display.name ??
      display.externalName ?? role.external_name ?? role.externalName ??
      menuItem.external_name ?? menuItem.externalName;
    normalized.internal_name = record.internal_name ?? record.internalName ??
      record.internal_name_item ?? display.internal_name ?? display.internalName ??
      role.internal_name ?? role.internalName ?? menuItem.internal_name ??
      menuItem.internalName;
  }

  if (relationType === "menu-elements") {
    const externalNameItem =
      record.external_name_item ??
      record.externalNameItem ??
      record.nombre;
    delete normalized.nombre;
    delete normalized.externalNameItem;
    if (externalNameItem !== undefined) {
      normalized.external_name_item = externalNameItem;
    }
  }

  if (
    relationType === "menu-elements" &&
    (record.displayOrder !== undefined || record.display_order !== undefined)
  ) {
    normalized.displayOrder = record.displayOrder ?? record.display_order;
  }

  return normalized;
}
