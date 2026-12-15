import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-snackbar",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/Snackbar")) return "\0test-snackbar";
      },
      load(id) {
        if (id === "\0test-snackbar") {
          return "export const useSnackbar = () => ({ error() {} });";
        }
      },
    },
  ],
});
after(() => server.close());

const { default: RelationEditor, resolveRelationValues } =
  await server.ssrLoadModule("/src/shared/components/RelationEditor.jsx");
const { default: StatusConfirmModal } = await server.ssrLoadModule(
  "/src/shared/components/StatusConfirmModal.jsx",
);
const { default: CellValueModal } = await server.ssrLoadModule(
  "/src/shared/components/CellValueModal.jsx",
);
const { default: SelectConfirmModal } = await server.ssrLoadModule(
  "/src/shared/components/SelectConfirmModal.jsx",
);
const { default: NumberConfirmModal } = await server.ssrLoadModule(
  "/src/shared/components/NumberConfirmModal.jsx",
);
const { default: CatalogModal } = await server.ssrLoadModule(
  "/src/shared/components/CatalogModal.jsx",
);
const { default: CatalogToolbar } = await server.ssrLoadModule(
  "/src/shared/components/CatalogToolbar.jsx",
);
const { default: CatalogTable } = await server.ssrLoadModule(
  "/src/shared/components/CatalogTable.jsx",
);
const { IdentifierValue } = await server.ssrLoadModule(
  "/src/shared/components/ViewValue.jsx",
);
const { RELATION_SCHEMAS } = await server.ssrLoadModule(
  "/src/modules/relations/config/relationSchemas.js",
);
const { CATALOG_SCHEMAS, validateCatalogPayload } = await server.ssrLoadModule(
  "/src/modules/administration/config/catalogSchemas.js",
);
const { normalizeRelationRecord } = await server.ssrLoadModule(
  "/src/shared/utils/normalizeRelationRecord.js",
);

function renderRelation(record, relationType = "user-roles") {
  return renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "view",
      schema: RELATION_SCHEMAS[relationType],
      parentLabel: "Usuario",
      record,
      options: {},
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
}

test("administration tables retain edit alongside view and status actions", () => {
  const html = renderToStaticMarkup(
    React.createElement(CatalogTable, {
      catalogType: "permissions",
      data: [{ id: "permission-1", external_name: "Usuarios", active: true }],
      canEdit: true,
      canStatus: true,
      onView: () => {},
      onEdit: () => {},
      onStatus: () => {},
    }),
  );
  assert.match(html, /title="Consultar"[^>]*aria-label="Consultar registro"/);
  assert.match(html, /title="Editar"[^>]*aria-label="Editar registro"/);
  assert.match(html, /title="Desactivar"[^>]*aria-label="Desactivar registro"/);
  assert.match(html, /aria-label="Editar registro"/);
  assert.match(html, /aria-label="Desactivar registro"/);
});

test("relation table actions expose tooltips and reflect inactive status", () => {
  for (const catalogType of Object.keys(RELATION_SCHEMAS)) {
    const html = renderToStaticMarkup(
      React.createElement(CatalogTable, {
        catalogType,
        selectedApplicationId: "app-1",
        applicationScopeId: "app-1",
        data: [
          { id: "active", active: true },
          { id: "inactive", active: false },
        ],
        canEdit: false,
        canStatus: true,
        onView: () => {},
        onStatus: () => {},
      }),
    );
    assert.equal(
      (html.match(/title="Consultar"/g) ?? []).length,
      2,
      catalogType,
    );
    assert.match(html, /title="Desactivar"/, catalogType);
    assert.match(html, /title="Reactivar"/, catalogType);
    assert.doesNotMatch(html, /title="Editar"/, catalogType);
  }
});

test("change-code modal shows the association, options and disabled initial save", () => {
  const html = renderToStaticMarkup(
    React.createElement(SelectConfirmModal, {
      title: "Cambiar Permiso",
      information: React.createElement(
        "div",
        { className: "catalog-confirm-information" },
        React.createElement("div", null, "Se cambiará el Código del Permiso"),
        React.createElement(
          "div",
          null,
          React.createElement("strong", null, "Recurso:"),
          " Usuarios",
        ),
        React.createElement(
          "div",
          null,
          React.createElement("strong", null, "Rol:"),
          " Administrador",
        ),
      ),
      label: "Permiso",
      options: [
        { id: "old", permission_code: "444", external_name: "Consulta" },
        { id: "new", permission_code: "777", external_name: "Total" },
      ],
      currentId: "old",
      optionLabel: (option) =>
        `${option.permission_code} - ${option.external_name}`,
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(
    html,
    /Se cambiará el Código del Permiso<\/div><div><strong>Recurso:<\/strong> Usuarios<\/div><div><strong>Rol:<\/strong> Administrador<\/div>/,
  );
  assert.match(
    html,
    /<option value="old" disabled="">444 - Consulta<\/option>/,
  );
  assert.match(html, /<option value="new">777 - Total<\/option>/);
  assert.match(
    html,
    /type="submit" class="catalog-primary" disabled="">Guardar cambios/,
  );
});

test("change-order modal suggests the next order and requires an explicit value", () => {
  const html = renderToStaticMarkup(React.createElement(NumberConfirmModal, {
    title: "Cambiar orden",
    information: React.createElement("div", null, "Elemento: Inicio", " Menú: Principal"),
    label: "Orden de visualización",
    suggestion: 11,
    validate: () => ({}),
    onClose: () => {},
    onSubmit: () => {},
  }));
  assert.match(html, /Elemento: Inicio/);
  assert.match(html, /Menú: Principal/);
  assert.match(html, /type="number" min="0" step="1"/);
  assert.match(html, /placeholder="Sugerido: 11"/);
  assert.match(html, /type="submit" class="catalog-primary" disabled="">Guardar cambios/);
});

test("shows the relation ID and associated table names when deactivating each relation", () => {
  const cases = [
    ["role-permissions", "role_name", "resource_name"],
    ["role-menus", "role_name", "menu_name"],
    ["role-modules", "role_name", "module_name"],
    ["module-resources", "module_name", "resource_name"],
    ["user-roles", "user_name", "role_name"],
    ["menu-elements", "menu_name", "menu_item_name"],
  ];
  for (const [type, parentField, itemField] of cases) {
    const schema = RELATION_SCHEMAS[type];
    const record = normalizeRelationRecord(
      {
        id: "relation-123",
        menu_item_id: "item-456",
        [parentField]: "Agrupador",
        [itemField]: "Elemento",
        active: true,
      },
      type,
    );
    const html = renderToStaticMarkup(
      React.createElement(StatusConfirmModal, {
        isOpen: true,
        record,
        label: schema.label,
        nameFields: schema.statusNameFields,
        onClose: () => {},
        onConfirm: () => {},
      }),
    );
    assert.match(html, /<h2 id="status-confirm-title">Desactivar<\/h2>/, type);
    assert.match(
      html,
      /ID de la Relación<\/span><input readOnly="" value="relation-123"/,
      type,
    );
    assert.match(
      html,
      /Relación<\/span><input readOnly="" value="Agrupador - Elemento"/,
      type,
    );
    assert.equal((html.match(/<input /g) ?? []).length, 2, type);
    assert.doesNotMatch(html, /Información|catalog-warning/, type);
  }
});

test("preserves the reactivation dialog and displays missing deactivation values explicitly", () => {
  const props = {
    isOpen: true,
    label: "Rol del usuario",
    nameFields: RELATION_SCHEMAS["user-roles"].statusNameFields,
    onClose: () => {},
    onConfirm: () => {},
  };
  const inactive = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      ...props,
      record: { id: "relation-123", active: false },
    }),
  );
  assert.match(inactive, /Reactivar Rol del usuario/);
  assert.match(inactive, /Confirmar reactivacion/);
  assert.doesNotMatch(inactive, /<input /);
  assert.match(inactive, /Información/);

  const missing = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      ...props,
      record: { active: true, user_name: "Usuario" },
    }),
  );
  assert.match(missing, /value="—"/);
  assert.match(missing, /value="Usuario - —"/);
});

test("omits information when deactivating administration catalogs", () => {
  const html = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      isOpen: true,
      record: { id: "catalog-123", name: "Catálogo", active: true },
      label: "Aplicación",
      onClose: () => {},
      onConfirm: () => {},
    }),
  );
  assert.match(html, /Desactivar Aplicación/);
  assert.match(html, /Catálogo/);
  assert.doesNotMatch(html, /Información|catalog-warning/);
  assert.doesNotMatch(html, /<input /);
});

test("shows the permission code only when deactivating a permission", () => {
  const props = {
    isOpen: true,
    label: CATALOG_SCHEMAS.permissions.label,
    statusField: CATALOG_SCHEMAS.permissions.statusField,
    onClose: () => {},
    onConfirm: () => {},
  };
  const active = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      ...props,
      record: {
        id: "permission-1",
        external_name: "Usuarios",
        permission_code: "007",
        active: true,
      },
    }),
  );
  assert.match(active, /Usuarios/);
  assert.match(active, /catalog-confirm-modal--administration/);
  assert.match(
    active,
    /class="form-group catalog-view-field"><span class="catalog-view-label">Código de Permiso<\/span><div class="catalog-view-value">007<\/div>/,
  );

  const missing = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      ...props,
      record: { id: "permission-1", active: true },
    }),
  );
  assert.match(
    missing,
    /Código de Permiso<\/span><div class="catalog-view-value">—<\/div>/,
  );

  const inactive = renderToStaticMarkup(
    React.createElement(StatusConfirmModal, {
      ...props,
      record: { id: "permission-1", permission_code: "007", active: false },
    }),
  );
  assert.doesNotMatch(inactive, /Código de Permiso|<input /);
});

test("formats administration cell modal labels without changing the displayed value", () => {
  const html = renderToStaticMarkup(
    React.createElement(CellValueModal, {
      isOpen: true,
      catalogType: "permissions",
      column: "CÓDIGO DE PERMISO",
      value: "007",
      onClose: () => {},
    }),
  );
  assert.match(html, /catalog-cell-modal--administration/);
  assert.match(html, /<dt>Catálogo<\/dt>/);
  assert.match(html, /<dd>Código de Permiso<\/dd>/);
  assert.match(html, />007<\/pre>/);
});

test("enables catalog save only when required fields are filled", () => {
  for (const [catalogType, schema] of Object.entries(CATALOG_SCHEMAS)) {
    for (const mode of ["create", "edit"]) {
      const fields =
        mode === "create" ? schema.createFields : schema.editFields;
      const props = {
        isOpen: true,
        mode,
        catalogType,
        options: { applications: [], modules: [] },
        onClose: () => {},
        onSubmit: () => {},
      };
      const incomplete = renderToStaticMarkup(
        React.createElement(CatalogModal, props),
      );
      assert.match(
        incomplete,
        /type="submit" class="catalog-primary" disabled=""/,
        `${catalogType} ${mode}`,
      );
      const record = Object.fromEntries(
        fields.map((field) => [field, field === "display_order" ? 0 : "valor"]),
      );
      const complete = renderToStaticMarkup(
        React.createElement(CatalogModal, { ...props, record }),
      );
      assert.match(
        complete,
        /type="submit" class="catalog-primary">/,
        `${catalogType} ${mode}`,
      );
      const saving = renderToStaticMarkup(
        React.createElement(CatalogModal, { ...props, record, saving: true }),
      );
      assert.match(saving, /type="submit" class="catalog-primary" disabled=""/);
    }
  }
  const whitespace = renderToStaticMarkup(
    React.createElement(CatalogModal, {
      isOpen: true,
      mode: "edit",
      catalogType: "applications",
      record: { code: "  ", name: "Nombre" },
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(whitespace, /type="submit" class="catalog-primary" disabled=""/);
  assert.ok(
    validateCatalogPayload(
      "applications",
      { code: "  ", name: "Nombre" },
      "edit",
    ).code,
  );
});

test("enables association save with required values, including fixed fields", () => {
  for (const [type, schema] of Object.entries(RELATION_SCHEMAS)) {
    const props = {
      isOpen: true,
      mode: "create",
      schema,
      options: {},
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    };
    const incomplete = renderToStaticMarkup(
      React.createElement(RelationEditor, props),
    );
    assert.match(
      incomplete,
      /type="submit" class="catalog-primary" disabled=""/,
      type,
    );
    const createDefaults = Object.fromEntries(
      schema.createFields.map((field) => [field, "id"]),
    );
    if (type === "menu-elements") createDefaults.display_order = 0;
    const completeProps = {
      ...props,
      createDefaults,
      fixedCreateValues: { applicationId: { value: "application" } },
    };
    const complete = renderToStaticMarkup(
      React.createElement(RelationEditor, completeProps),
    );
    assert.match(complete, /type="submit" class="catalog-primary">/, type);
    const saving = renderToStaticMarkup(
      React.createElement(RelationEditor, { ...completeProps, saving: true }),
    );
    assert.match(
      saving,
      /type="submit" class="catalog-primary" disabled=""/,
      type,
    );
    if (type === "role-permissions") {
      const missingFixed = renderToStaticMarkup(
        React.createElement(RelationEditor, {
          ...completeProps,
          fixedCreateValues: {},
        }),
      );
      assert.match(
        missingFixed,
        /type="submit" class="catalog-primary" disabled=""/,
      );
    }
  }
});

test("respects required and optional fields when editing relations", () => {
  const props = {
    isOpen: true,
    mode: "edit",
    schema: RELATION_SCHEMAS["role-permissions"],
    options: {},
    selectedIds: [],
    onClose: () => {},
    onSubmit: () => {},
  };
  const incomplete = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      record: { applicationId: "app", resourceId: "resource" },
    }),
  );
  assert.match(incomplete, /type="submit" class="catalog-primary" disabled=""/);
  const complete = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      record: {
        applicationId: "app",
        resourceId: "resource",
        permissionId: "permission",
      },
    }),
  );
  assert.match(complete, /type="submit" class="catalog-primary">/);
  const optional = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      schema: RELATION_SCHEMAS["menu-elements"],
      record: { display_order: 0 },
    }),
  );
  assert.match(optional, /type="submit" class="catalog-primary">/);
});

test("formats catalog form labels and column selector labels", () => {
  const modal = renderToStaticMarkup(
    React.createElement(CatalogModal, {
      isOpen: true,
      mode: "create",
      catalogType: "permissions",
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(
    modal,
    /<label for="catalog-internal_name">Nombre Interno<\/label>/,
  );
  assert.match(
    modal,
    /<label for="catalog-permission_code">Codigo de Permiso<\/label>/,
  );

  const toolbar = renderToStaticMarkup(
    React.createElement(CatalogToolbar, {
      catalogType: "permissions",
      search: "",
      onSearch: () => {},
      statusFilter: "all",
      onStatusFilter: () => {},
      availableColumns: ["application"],
      visibleColumns: ["application"],
      labelFor: () => "ID DE APLICACIÓN",
      columnsOpen: true,
      columnSearch: "",
      characterDraft: 20,
    }),
  );
  assert.match(toolbar, />Id de Aplicación<\/span>/);
  assert.match(toolbar, /aria-label="Buscar Columnas"/);
});

test("formats multiword relation field labels with lowercase connectors", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["menu-elements"],
      parentLabel: "Menú",
      options: {},
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(
    html,
    /<label for="relation-menu_item_id">Elemento de Menú<\/label>/,
  );
});

test("shows the selected menu, disables associated items and suggests the next order", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["menu-elements"],
      parentLabel: "Menú",
      parentValue: "Seguridad",
      createDefaults: { display_order: 10 },
      disabledOptionIds: { menu_item_id: ["item-1", "item-2"] },
      options: {
        menuItems: [
          { id: "item-1", name: "Usuarios" },
          { id: "item-2", name: "Roles" },
          { id: "item-3", name: "Permisos" },
        ],
      },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(html, /<label for="relation-parent">Menú<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="Seguridad"\/>/,
  );
  assert.match(html, /<option value="item-1" disabled="">Usuarios<\/option>/);
  assert.match(html, /<option value="item-2" disabled="">Roles<\/option>/);
  assert.match(html, /<option value="item-3">Permisos<\/option>/);
  assert.match(html, /<input id="relation-display_order"[^>]*value="10"/);
});

test("formats administration detail and audit labels without altering values", () => {
  const html = renderToStaticMarkup(
    React.createElement(CatalogModal, {
      isOpen: true,
      mode: "view",
      catalogType: "roles",
      record: {
        id: "role-1",
        external_name: "ADMINISTRADOR",
        internal_name: "admin_role",
        created_by: "admin@example.com",
        ip_creation: "192.0.2.1",
      },
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(html, /catalog-view-label">Nombre del Rol<\/span>/);
  assert.match(html, /catalog-view-label">Nombre Interno<\/span>/);
  assert.match(html, /catalog-view-label">Creado por<\/span>/);
  assert.match(html, /catalog-view-label">Ip de Creación<\/span>/);
  assert.match(html, />ADMINISTRADOR</);
  assert.match(html, />admin_role</);
});

test("shows the selected user in a disabled field in the compact role association form", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["user-roles"],
      parentLabel: "Usuario",
      parentValue: "admin@example.com",
      options: { roles: [{ id: "role-1", name: "Administrador" }] },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );

  assert.match(html, /catalog-modal--compact/);
  assert.match(html, /<label for="relation-parent">Usuario<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="admin@example.com"\/>/,
  );
  assert.ok(html.indexOf(">Usuario</label>") < html.indexOf(">Rol</label>"));
  assert.match(html, /<option value="role-1">Administrador<\/option>/);
});

test("disables associated roles without disabling available roles", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["user-roles"],
      parentLabel: "Usuario",
      parentValue: "admin@example.com",
      disabledOptionIds: { roleId: ["role-1", "role-2"] },
      options: {
        roles: [
          { id: "role-1", name: "Administrador" },
          { id: "role-2", name: "Invitado" },
          { id: "role-3", name: "Colaborador" },
        ],
      },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );
  assert.match(
    html,
    /<option value="role-1" disabled="">Administrador<\/option>/,
  );
  assert.match(html, /<option value="role-2" disabled="">Invitado<\/option>/);
  assert.match(html, /<option value="role-3">Colaborador<\/option>/);
});

test("disables associated modules, resources and menus but keeps them visible", () => {
  for (const [type, field, source] of [
    ["role-modules", "moduleId", "modules"],
    ["module-resources", "resourceId", "resources"],
    ["role-menus", "menuId", "menus"],
  ]) {
    const html = renderToStaticMarkup(
      React.createElement(RelationEditor, {
        isOpen: true,
        mode: "create",
        schema: RELATION_SCHEMAS[type],
        parentLabel: "Rol",
        disabledOptionIds: { [field]: ["associated"] },
        options: {
          [source]: [
            { id: "associated", external_name: "Asociado" },
            { id: "available", external_name: "Disponible" },
          ],
        },
        selectedIds: [],
        onClose: () => {},
        onSubmit: () => {},
      }),
    );
    assert.match(
      html,
      /<option value="associated" disabled="">Asociado<\/option>/,
      type,
    );
    assert.match(html, /<option value="available">Disponible<\/option>/, type);
  }
});

test("disables associated resources and shows permission codes and names", () => {
  const props = {
    isOpen: true,
    mode: "create",
    schema: RELATION_SCHEMAS["role-permissions"],
    parentLabel: "Rol",
    disabledOptionIds: { resourceId: ["users"] },
    options: {
      resources: [
        { id: "users", name: "Usuarios" },
        { id: "roles", name: "Roles" },
      ],
      permissions: [
        { id: "read", external_name: "Consultar", permission_code: "444" },
        { id: "write", external_name: "Modificar", permissionCode: "644" },
        { id: "other", permission_code: "000" },
        { id: "fourth", externalName: "Solo Nombre" },
        { id: "fifth", name: "Alternativo" },
      ],
    },
    selectedIds: [],
    onClose: () => {},
    onSubmit: () => {},
  };
  const html = renderToStaticMarkup(React.createElement(RelationEditor, props));
  assert.match(html, /<option value="users" disabled="">Usuarios<\/option>/);
  assert.match(html, /<option value="roles">Roles<\/option>/);
  assert.match(html, /<select id="relation-permissionId" disabled="">/);
  assert.match(html, /<option value="read">444 - Consultar<\/option>/);
  assert.match(html, /<option value="write">644 - Modificar<\/option>/);
  assert.match(html, /<option value="other">000<\/option>/);
  assert.match(html, /<option value="fourth">Solo Nombre<\/option>/);
  assert.match(html, /<option value="fifth">Alternativo<\/option>/);
  const withResource = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      createDefaults: { resourceId: "roles" },
    }),
  );
  assert.match(withResource, /<select id="relation-permissionId">/);

  const edit = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      mode: "edit",
      record: { resourceId: "users", permissionId: "read" },
    }),
  );
  assert.match(edit, /<option value="users" selected="">Usuarios<\/option>/);
  assert.match(edit, /<option value="read" selected="">Consultar<\/option>/);
  assert.match(edit, /<select id="relation-permissionId">/);
});

test("shows the selected role in a disabled field when associating a module", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["role-modules"],
      parentLabel: "Rol",
      parentValue: "Administrador",
      options: { modules: [{ id: "module-1", name: "Usuarios" }] },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );

  assert.match(html, /<label for="relation-parent">Rol<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="Administrador"\/>/,
  );
  assert.ok(html.indexOf(">Rol</label>") < html.indexOf(">Módulo</label>"));
  assert.match(html, /<option value="module-1">Usuarios<\/option>/);
});

test("shows the selected role and external menu names when associating a menu", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["role-menus"],
      parentLabel: "Rol",
      parentValue: "Administrador",
      options: {
        menus: [
          {
            id: "menu-1",
            name: "menu_iam_security",
            external_name: "Seguridad",
          },
          { id: "menu-2", name: "menu_iam_audit", externalName: "Auditoría" },
          { id: "menu-3", internal_name: "menu_iam_monitoring" },
        ],
      },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );

  assert.match(html, /Asociar Menú a Rol/);
  assert.match(html, /<label for="relation-parent">Rol<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="Administrador"\/>/,
  );
  assert.ok(html.indexOf(">Rol</label>") < html.indexOf(">Menú</label>"));
  assert.match(html, /<option value="menu-1">Seguridad<\/option>/);
  assert.match(html, /<option value="menu-2">Auditoría<\/option>/);
  assert.match(html, /<option value="menu-3">menu_iam_monitoring<\/option>/);
  assert.doesNotMatch(html, /menu_iam_security|menu_iam_audit/);
});

test("shows the selected module in a disabled field when associating a resource", () => {
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      isOpen: true,
      mode: "create",
      schema: RELATION_SCHEMAS["module-resources"],
      parentLabel: "Módulo",
      parentValue: "Administración",
      options: { resources: [{ id: "resource-1", name: "Usuarios" }] },
      selectedIds: [],
      onClose: () => {},
      onSubmit: () => {},
    }),
  );

  assert.match(html, /<label for="relation-parent">Módulo<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="Administración"\/>/,
  );
  assert.ok(html.indexOf(">Módulo</label>") < html.indexOf(">Recurso</label>"));
  assert.match(html, /<option value="resource-1">Usuarios<\/option>/);
});

test("shows the selected role and application when associating a permission", () => {
  const schema = RELATION_SCHEMAS["role-permissions"];
  const fixedCreateValues = {
    applicationId: { value: "app-1", label: "Gestión" },
  };
  const props = {
    isOpen: true,
    schema,
    parentLabel: "Rol",
    parentValue: "Administrador",
    fixedCreateValues,
    options: {
      applications: [{ id: "app-1", name: "Gestión" }],
      resources: [{ id: "resource-1", name: "Usuarios" }],
      permissions: [{ id: "permission-1", name: "Consultar" }],
    },
    selectedIds: [],
    onClose: () => {},
    onSubmit: () => {},
  };
  const html = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      mode: "create",
    }),
  );
  assert.match(html, /<label for="relation-parent">Rol<\/label>/);
  assert.match(
    html,
    /<input id="relation-parent" type="text" disabled="" value="Administrador"\/>/,
  );
  assert.match(html, /<label for="relation-applicationId">Aplicación<\/label>/);
  assert.match(
    html,
    /<input id="relation-applicationId" type="text" disabled="" value="Gestión"\/>/,
  );
  assert.ok(html.indexOf(">Rol</label>") < html.indexOf(">Aplicación</label>"));
  assert.ok(
    html.indexOf(">Aplicación</label>") < html.indexOf(">Recurso</label>"),
  );
  assert.match(html, /<option value="resource-1">Usuarios<\/option>/);
  assert.match(html, /<option value="permission-1">Consultar<\/option>/);

  const values = {
    applicationId: "",
    resourceId: "resource-1",
    permissionId: "permission-1",
  };
  assert.deepEqual(
    resolveRelationValues(schema, "create", values, fixedCreateValues),
    {
      applicationId: "app-1",
      resourceId: "resource-1",
      permissionId: "permission-1",
    },
  );
  assert.equal(
    resolveRelationValues(schema, "create", values, {}).applicationId,
    "",
  );
  assert.deepEqual(
    resolveRelationValues(schema, "edit", values, fixedCreateValues),
    values,
  );

  const editHtml = renderToStaticMarkup(
    React.createElement(RelationEditor, {
      ...props,
      mode: "edit",
      record: { applicationId: "app-1" },
    }),
  );
  assert.match(editHtml, /<select id="relation-applicationId"/);
  assert.doesNotMatch(editHtml, /relation-parent/);
});

test("uses compact width only for association forms across relation types", () => {
  for (const [relationType, schema] of Object.entries(RELATION_SCHEMAS)) {
    for (const mode of ["create", "edit", "view"]) {
      const html = renderToStaticMarkup(
        React.createElement(RelationEditor, {
          isOpen: true,
          mode,
          schema,
          parentLabel: "Rol",
          parentValue: "Administrador",
          options: {},
          selectedIds: [],
          onClose: () => {},
          onSubmit: () => {},
        }),
      );

      assert.equal(
        html.includes("catalog-modal--compact"),
        mode === "create",
        `${relationType} ${mode}`,
      );
      if (
        ![
          "user-roles",
          "role-modules",
          "role-menus",
          "module-resources",
          "role-permissions",
          "menu-elements",
        ].includes(relationType) ||
        mode !== "create"
      ) {
        assert.doesNotMatch(html, /relation-parent/);
      }
    }
  }
});

test("shows associated names with their ID tooltips and copy controls, without duplicate fields", () => {
  for (const ids of [
    { user_id: "user-123", role_id: "role-456" },
    { userId: "user-123", roleId: "role-456" },
  ]) {
    const html = renderRelation({
      id: "assignment-1",
      ...ids,
      user: { id: "user-123" },
      role: { id: "role-456" },
      user_name: "admin@example.com",
      role_name: "ADMINISTRADOR",
      active: false,
      created_at: "2026-12-10T15:30:00Z",
    });

    assert.doesNotMatch(html, /catalog-view-label">(?:Usuario|Rol)<\/span>/);
    assert.match(html, /title="ID USUARIO: user-123"/);
    assert.match(html, /title="ID ROL: role-456"/);
    assert.match(html, /aria-label="Copiar ID de usuario"/);
    assert.match(html, /aria-label="Copiar correo de usuario"/);
    assert.match(html, /aria-label="Copiar ID de rol"/);
    assert.match(html, /aria-label="Copiar nombre de rol"/);
    assert.match(
      html,
      /class="form-group catalog-view-field catalog-field--span-2" title="ID USUARIO: user-123"/,
    );
    assert.match(
      html,
      /class="form-group catalog-view-field catalog-field--span-2" title="ID ROL: role-456"/,
    );
    assert.ok(html.indexOf("Usuario Asociado") < html.indexOf("Rol Asociado"));
    assert.match(html, /Campos de Auditoría/);
    assert.match(html, /Inactivo/);
  }
});

test("renders menu-element details with the assignment ID, two rows and standard audit fields", () => {
  const record = normalizeRelationRecord(
    {
      id: "assignment-123",
      menu_id: "menu-1",
      menu_item_id: "item-2",
      applicationId: "application-3",
      menu_name: "Menú",
      menu_item_name: "Elemento",
      application_name: "Gestión",
      display_order: 2,
      description: "Descripción visible",
      active: false,
      created_by: "creator",
      created_at: "2026-12-10T15:30:00Z",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      updated_at: "2026-12-11T15:30:00Z",
      ip_update: "192.0.2.2",
      unexpected_field: "must-not-appear",
    },
    "menu-elements",
    { preserveId: true },
  );
  const html = renderRelation(record, "menu-elements");

  assert.match(html, /<span>ID:<\/span>[\s\S]*?assignment-123/);
  assert.match(html, /Inactivo/);
  assert.doesNotMatch(html, />STATUS:/);
  const firstRow = html.indexOf(
    'catalog-view-grid__row" style="--catalog-row-columns:3"',
  );
  const menu = html.indexOf("Menú Asociado");
  const item = html.indexOf("Elemento de Menú Asociado");
  const application = html.indexOf("Aplicación Asociada");
  const secondRow = html.indexOf(
    'catalog-view-grid__row" style="--catalog-row-columns:2"',
  );
  const order = html.indexOf("Orden de Visualización");
  const description = html.indexOf("Descripción");
  assert.ok(
    firstRow >= 0 && firstRow < menu && menu < item && item < application,
  );
  assert.ok(
    application < secondRow && secondRow < order && order < description,
  );
  assert.match(html, /title="ID MENÚ: menu-1"/);
  assert.match(html, /title="ID ELEMENTO DE MENÚ: item-2"/);
  assert.match(html, /title="ID APLICACIÓN: application-3"/);
  assert.match(html, /aria-label="Copiar ID de menú"/);
  assert.match(html, /aria-label="Copiar ID de elemento de menú"/);
  assert.match(html, /aria-label="Copiar ID de aplicación"/);
  assert.match(html, /Descripción visible/);
  assert.doesNotMatch(html, /must-not-appear/);
  assert.match(html, /Campos de Auditoría/);
  for (const label of [
    "Creado por",
    "Fecha de Creación",
    "Ip de Creación",
    "Actualizado por",
    "Fecha de Actualización",
    "Ip de Actualización",
  ]) {
    assert.ok(html.includes(label), `Missing audit label: ${label}`);
  }
  assert.equal((html.match(/class="catalog-audit__date"/g) ?? []).length, 2);
});

test("keeps configured menu-element rows separate when fields are missing", () => {
  const html = renderRelation(
    {
      id: "assignment",
      menu_name: "Menú",
      description: "Descripción visible",
      active: true,
    },
    "menu-elements",
  );
  assert.equal(
    (
      html.match(/catalog-view-grid__row" style="--catalog-row-columns:1"/g) ??
      []
    ).length,
    2,
  );
  assert.ok(html.indexOf("Menú Asociado") < html.indexOf("Descripción"));
});

test("renders role-permission details in two rows and the standard audit grid", () => {
  const html = renderRelation(
    {
      id: "assignment-123",
      role_id: "role-1",
      resource_id: "resource-2",
      permission_id: "permission-3",
      application_id: "application-4",
      role_name: "Administrador",
      resource_name: "Usuarios",
      permission_code: "777",
      application_name: "Gestión",
      active: false,
      created_by: "creator",
      created_at: "2026-12-10T15:30:00Z",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      updated_at: "2026-12-11T15:30:00Z",
      ip_update: "192.0.2.2",
      description: "hidden description",
    },
    "role-permissions",
  );

  assert.match(html, /assignment-123/);
  assert.match(html, /Inactivo/);
  assert.doesNotMatch(html, />STATUS:/);
  const role = html.indexOf("Rol Asociado");
  const resource = html.indexOf("Recurso Asociado");
  const secondRow = html.indexOf(
    'catalog-view-grid__row" style="--catalog-row-columns:2"',
  );
  const permission = html.indexOf("Código de Permiso");
  const application = html.indexOf("Aplicación Asociada");
  assert.ok(role >= 0 && role < resource && resource < secondRow);
  assert.ok(secondRow < permission && permission < application);
  assert.match(html, /title="ID ROL: role-1"/);
  assert.match(html, /title="ID RECURSO: resource-2"/);
  assert.match(html, /title="ID PERMISO: permission-3"/);
  assert.match(html, /title="ID APLICACIÓN: application-4"/);
  assert.match(html, /aria-label="Copiar ID de permiso"/);
  assert.match(html, /aria-label="Copiar código de permiso"/);
  assert.doesNotMatch(html, /hidden description/);
  assert.match(html, /Campos de Auditoría/);
  for (const label of [
    "Creado por",
    "Fecha de Creación",
    "Ip de Creación",
    "Actualizado por",
    "Fecha de Actualización",
    "Ip de Actualización",
  ]) {
    assert.ok(html.includes(label), `Missing audit label: ${label}`);
  }
  assert.equal((html.match(/class="catalog-audit__date"/g) ?? []).length, 2);
});

test("renders role-menu detail in a uniform row with the standard audit grid", () => {
  const html = renderRelation(
    {
      id: "assignment-123",
      role_id: "role-1",
      menu_id: "menu-2",
      application_id: "application-3",
      role_name: "Administrador",
      menu_name: "Administración",
      application_name: "Gestión",
      active: false,
      created_by: "creator",
      created_at: "2026-12-10T15:30:00Z",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      updated_at: "2026-12-11T15:30:00Z",
      ip_update: "192.0.2.2",
      menuId: "menu-2",
      description: "hidden description",
    },
    "role-menus",
  );

  assert.match(html, /assignment-123/);
  assert.match(html, /Inactivo/);
  assert.doesNotMatch(html, />STATUS:/);
  assert.match(html, /catalog-view-grid__row" style="--catalog-row-columns:3"/);
  const role = html.indexOf("Rol Asociado");
  const menu = html.indexOf("Menú Asociado");
  const application = html.indexOf("Aplicación Asociada");
  assert.ok(role >= 0 && role < menu && menu < application);
  assert.match(html, /title="ID ROL: role-1"/);
  assert.match(html, /title="ID MENÚ: menu-2"/);
  assert.match(html, /title="ID APLICACIÓN: application-3"/);
  assert.match(html, /aria-label="Copiar ID de rol"/);
  assert.match(html, /aria-label="Copiar ID de menú"/);
  assert.match(html, /aria-label="Copiar ID de aplicación"/);
  assert.doesNotMatch(html, /hidden description/);
  assert.match(html, /Campos de Auditoría/);
  for (const label of [
    "Creado por",
    "Fecha de Creación",
    "Ip de Creación",
    "Actualizado por",
    "Fecha de Actualización",
    "Ip de Actualización",
  ]) {
    assert.ok(html.includes(label), `Missing audit label: ${label}`);
  }
  assert.equal((html.match(/class="catalog-audit__date"/g) ?? []).length, 2);
});

test("renders only the requested role-module detail fields in a uniform row and standard audit grid", () => {
  const html = renderRelation(
    {
      id: "assignment-123",
      role_id: "role-123",
      module_id: "module-456",
      application_id: "app-789",
      role_name: "Administrador",
      module_name: "Usuarios",
      application_name: "Gestión",
      active: false,
      created_by: "creator",
      created_at: "2026-12-10T15:30:00Z",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      updated_at: "2026-12-11T15:30:00Z",
      ip_update: "192.0.2.2",
      unexpected_field: "must-not-appear",
      moduleId: "module-456",
      description: "hidden description",
    },
    "role-modules",
  );

  assert.match(html, /assignment-123/);
  assert.match(html, /Inactivo/);
  assert.doesNotMatch(html, />STATUS:/);
  assert.match(html, /catalog-view-grid__row" style="--catalog-row-columns:3"/);
  const role = html.indexOf("Rol Asociado");
  const module = html.indexOf("Módulo Asociado");
  const application = html.indexOf("Aplicación Asociada");
  assert.ok(role >= 0 && role < module && module < application);
  assert.match(html, /title="ID ROL: role-123"/);
  assert.match(html, /title="ID MÓDULO: module-456"/);
  assert.match(html, /title="ID APLICACIÓN: app-789"/);
  assert.match(html, /aria-label="Copiar ID de rol"/);
  assert.match(html, /aria-label="Copiar ID de módulo"/);
  assert.match(html, /aria-label="Copiar ID de aplicación"/);
  assert.doesNotMatch(html, /must-not-appear|hidden description/);
  assert.match(html, /Campos de Auditoría/);
  for (const label of [
    "Creado por",
    "Fecha Creación",
    "Ip de Creación",
    "Actualizado por",
    "Fecha Actualización",
    "Ip de Actualización",
  ]) {
    assert.ok(html.includes(label), `Missing audit label: ${label}`);
  }
  assert.equal((html.match(/class="catalog-audit__date"/g) ?? []).length, 2);
});

test("renders module-resource detail in two equal columns with standard audit fields", () => {
  const html = renderRelation(
    {
      id: "assignment-123",
      module_id: "module-456",
      resource_id: "resource-789",
      module_name: "Administración",
      resource_name: "Usuarios",
      active: false,
      created_by: "creator",
      created_at: "2026-12-10T15:30:00Z",
      ip_creation: "192.0.2.1",
      updated_by: "editor",
      updated_at: "2026-12-11T15:30:00Z",
      ip_update: "192.0.2.2",
      application_id: "unrequested-application",
      description: "hidden description",
    },
    "module-resources",
  );

  assert.match(html, /assignment-123/);
  assert.match(html, /Inactivo/);
  assert.doesNotMatch(html, />STATUS:/);
  assert.match(html, /catalog-view-grid__row" style="--catalog-row-columns:2"/);
  const module = html.indexOf("Módulo Asociado");
  const resource = html.indexOf("Recurso Asociado");
  assert.ok(module >= 0 && module < resource);
  assert.match(html, /title="ID MÓDULO: module-456"/);
  assert.match(html, /title="ID RECURSO: resource-789"/);
  assert.match(html, /aria-label="Copiar ID de módulo"/);
  assert.match(html, /aria-label="Copiar ID de recurso"/);
  assert.match(html, /aria-label="Copiar nombre de módulo"/);
  assert.match(html, /aria-label="Copiar nombre de recurso"/);
  assert.doesNotMatch(html, /unrequested-application|hidden description/);
  assert.match(html, /Campos de Auditoría/);
  for (const label of [
    "Creado por",
    "Fecha de Creación",
    "Ip de Creación",
    "Actualizado por",
    "Fecha de Actualización",
    "Ip de Actualización",
  ]) {
    assert.ok(html.includes(label), `Missing audit label: ${label}`);
  }
  assert.equal((html.match(/class="catalog-audit__date"/g) ?? []).length, 2);
});

test("associated identifier controls copy the matching ID and name", () => {
  const copied = [];
  const element = IdentifierValue({
    name: "admin@example.com",
    id: "user-123",
    entityLabel: "Usuario",
    valueLabel: "correo",
    copyKey: "user_name",
    onCopy: (...args) => copied.push(args),
  });
  const buttons = element.props.children[1].props.children;
  buttons[0].props.onClick();
  buttons[1].props.onClick();
  assert.deepEqual(copied, [
    ["user-123", "user_name:id"],
    ["admin@example.com", "user_name:name"],
  ]);
});
