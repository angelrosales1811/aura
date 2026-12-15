export function readRelationIdentifier(record, field) {
  const camelField = field.replace(/_([a-z])/g, (_, letter) =>
    letter.toUpperCase(),
  );
  const entityField = field.replace(/_id$/, "");
  const camelEntityField = entityField.replace(/_([a-z])/g, (_, letter) =>
    letter.toUpperCase(),
  );
  return record?.[field] ?? record?.[camelField] ??
    record?.[entityField]?.id ?? record?.[camelEntityField]?.id;
}

export function readRelationDetailQuery(record, fields = {}) {
  return Object.fromEntries(
    Object.entries(fields).map(([parameter, field]) => {
      const value = readRelationIdentifier(record, field);
      if (!value) {
        throw new Error("No se pudo identificar la relación seleccionada.");
      }
      return [parameter, value];
    }),
  );
}

export function getAssociatedRelationIds(records, identifierField) {
  return records.map((record) => {
    const id = readRelationIdentifier(record, identifierField);
    if (id == null || id === "") {
      throw new Error("No se pudo identificar una relación existente.");
    }
    return String(id);
  });
}

export function getRelationCreateContext(records, identifierField, orderField) {
  const associatedIds = getAssociatedRelationIds(records, identifierField);
  let maxOrder = -1;
  for (const record of records) {
    const rawOrder = record[orderField] ??
      record[orderField.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())];
    if (rawOrder == null || String(rawOrder).trim() === "") {
      throw new Error("No se pudo identificar el orden de un elemento asociado.");
    }
    const order = Number(rawOrder);
    if (!Number.isSafeInteger(order) || order < 0 || order === Number.MAX_SAFE_INTEGER) {
      throw new Error("El orden de un elemento asociado no es válido.");
    }
    maxOrder = Math.max(maxOrder, order);
  }
  return { associatedIds, nextOrder: maxOrder + 1 };
}

function relationId(record, relationType) {
  if (relationType === "role-permissions") {
    return record.id;
  }
  if (relationType === "role-menus") {
    return record.id;
  }
  if (relationType === "role-modules") {
    return record.id;
  }
  if (relationType === "module-resources") {
    return record.id;
  }
  if (relationType === "user-roles") {
    return record.id;
  }
  if (relationType === "menu-elements") {
    return record.menuItemId ?? record.menu_item_id ?? record.menuItem?.id;
  }
  return record.resourceId ?? record.resource_id ?? record.resource?.id;
}

export function normalizeRelationRecord(record, relationType, { preserveId = false } = {}) {
  const id = preserveId ? record.id : relationId(record, relationType);
  const normalized = {
    ...record,
    id: id ?? record.id,
    active: record.active !== false,
  };

  if (relationType === "user-roles") {
    const user = record.user ?? {};
    const role = record.role ?? {};
    normalized.user_name = record.user_name ?? record.userName ??
      user.user_name ?? user.userName ?? user.email ?? user.name;
    normalized.role_name = record.role_name ?? record.roleName ??
      role.role_name ?? role.roleName ?? role.external_name ??
      role.externalName ?? role.name;
  } else if (
    ![
      "role-permissions",
      "role-menus",
      "role-modules",
      "module-resources",
      "menu-elements",
    ].includes(relationType)
  ) {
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
    const menuItemName =
      record.menu_item_name ??
      record.menuItemName ??
      record.external_name_item ??
      record.externalNameItem ??
      record.nombre;
    delete normalized.nombre;
    delete normalized.external_name_item;
    delete normalized.externalNameItem;
    delete normalized.menuItemName;
    if (menuItemName !== undefined) {
      normalized.menu_item_name = menuItemName;
    }
  }

  if (
    relationType === "menu-elements" &&
    (record.displayOrder !== undefined || record.display_order !== undefined)
  ) {
    normalized.display_order = record.display_order ?? record.displayOrder;
    delete normalized.displayOrder;
  }

  return normalized;
}
