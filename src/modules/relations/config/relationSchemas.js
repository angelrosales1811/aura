export const RELATION_SCHEMAS = {
  "role-permissions": {
    label: "Permiso del rol",
    catalogType: "role-permissions",
    createFields: ["applicationId", "resourceId", "permissionId"],
    editFields: ["applicationId", "resourceId", "permissionId"],
    fields: {
      applicationId: { label: "Aplicacion", type: "select", optionsSource: "applications" },
      resourceId: { label: "Recurso", type: "select", optionsSource: "resources" },
      permissionId: { label: "Permiso", type: "select", optionsSource: "permissions" },
    },
  },
  "role-menus": {
    label: "Menu del rol",
    catalogType: "role-menus",
    createFields: ["menuId"],
    editFields: ["menuIds"],
    fields: {
      menuId: { label: "Menu", type: "select", optionsSource: "menus" },
      menuIds: { label: "Menus", type: "multiselect", optionsSource: "menus" },
    },
  },
  "role-modules": {
    label: "Modulo del rol",
    catalogType: "role-modules",
    createFields: ["moduleId"],
    editFields: ["moduleIds"],
    fields: {
      moduleId: { label: "Modulo", type: "select", optionsSource: "modules" },
      moduleIds: { label: "Modulos", type: "multiselect", optionsSource: "modules" },
    },
  },
  "module-resources": {
    label: "Recurso del modulo",
    catalogType: "module-resources",
    createFields: ["resourceId"],
    editFields: ["resourceIds"],
    fields: {
      resourceId: { label: "Recurso", type: "select", optionsSource: "resources" },
      resourceIds: { label: "Recursos", type: "multiselect", optionsSource: "resources" },
    },
  },
  "user-roles": {
    label: "Rol del usuario",
    catalogType: "user-roles",
    createFields: ["roleId"],
    editFields: ["roleIds"],
    fields: {
      roleId: { label: "Rol", type: "select", optionsSource: "roles" },
      roleIds: { label: "Roles", type: "multiselect", optionsSource: "roles" },
    },
  },
  "menu-elements": {
    label: "Elemento del menu",
    catalogType: "menu-elements",
    createFields: ["menu_item_id", "display_order"],
    editFields: ["display_order", "description"],
    fields: {
      menu_item_id: { label: "Elemento de menu", type: "select", optionsSource: "menuItems" },
      display_order: { label: "Orden", type: "number", required: false },
      description: { label: "Descripcion", type: "textarea", required: false },
    },
  },
};
