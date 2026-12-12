export const RELATION_SCHEMAS = {
  "role-permissions": {
    label: "Permiso del rol",
    associationItemLabel: "Permiso",
    catalogType: "role-permissions",
    applicationScoped: true,
    createFields: ["applicationId", "resourceId", "permissionId"],
    editFields: ["applicationId", "resourceId", "permissionId"],
    fields: {
      applicationId: {
        label: "Aplicacion",
        type: "select",
        optionsSource: "applications",
      },
      resourceId: {
        label: "Recurso",
        type: "select",
        optionsSource: "resources",
      },
      permissionId: {
        label: "Permiso",
        type: "select",
        optionsSource: "permissions",
      },
    },
  },
  "role-menus": {
    label: "Menu del rol",
    associationItemLabel: "Menu",
    catalogType: "role-menus",
    applicationScoped: true,
    createFields: ["menuId"],
    editFields: ["menuIds"],
    fields: {
      menuId: { label: "Menu", type: "select", optionsSource: "menus" },
      menuIds: { label: "Menus", type: "multiselect", optionsSource: "menus" },
    },
  },
  "role-modules": {
    label: "Módulo del rol",
    associationItemLabel: "Módulo",
    catalogType: "role-modules",
    applicationScoped: true,
    createFields: ["moduleId"],
    editFields: ["moduleIds"],
    fields: {
      moduleId: { label: "Módulo", type: "select", optionsSource: "modules" },
      moduleIds: {
        label: "Módulos",
        type: "multiselect",
        optionsSource: "modules",
      },
    },
  },
  "module-resources": {
    label: "Recurso del módulo",
    associationItemLabel: "Recurso",
    catalogType: "module-resources",
    applicationScoped: true,
    createFields: ["resourceId"],
    editFields: ["resourceIds"],
    fields: {
      resourceId: {
        label: "Recurso",
        type: "select",
        optionsSource: "resources",
      },
      resourceIds: {
        label: "Recursos",
        type: "multiselect",
        optionsSource: "resources",
      },
    },
  },
  "user-roles": {
    label: "Rol del usuario",
    associationItemLabel: "Rol",
    catalogType: "user-roles",
    createFields: ["roleId"],
    editFields: ["roleIds"],
    fields: {
      roleId: { label: "Rol", type: "select", optionsSource: "roles" },
      roleIds: { label: "Roles", type: "multiselect", optionsSource: "roles" },
    },
  },
  "menu-elements": {
    label: "Elemento del menú",
    associationItemLabel: "Elemento",
    catalogType: "menu-elements",
    applicationScoped: true,
    createFields: ["menu_item_id", "display_order"],
    editFields: ["display_order", "description"],
    fields: {
      menu_item_id: {
        label: "Elemento de menú",
        type: "select",
        optionsSource: "menuItems",
      },
      display_order: {
        label: "Orden",
        type: "number",
        required: false,
        min: 0,
      },
      description: { label: "Descripción", type: "textarea", required: false },
    },
  },
};
