import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [{
    name: "test-relation-catalog",
    enforce: "pre",
    resolveId(source, importer) {
      if (source.endsWith("/Snackbar")) return "\0relation-test-snackbar";
      if (source.endsWith("/authStore")) return "\0relation-test-auth";
      if (source === "./CatalogTable" && importer?.includes("RelationCatalog.jsx")) {
        return "\0relation-test-table";
      }
    },
    load(id) {
      if (id === "\0relation-test-snackbar") {
        return "export const useSnackbar = () => ({ error() {}, success() {}, info() {} });";
      }
      if (id === "\0relation-test-auth") {
        return `export const useAuthStore = (selector) => selector({ user: {
          permissions: { app: {
            resource_iam_roles: [globalThis.__testRolePermission ?? "777"], resource_iam_modules: ["777"],
            resource_iam_users: ["777"], resource_iam_navigation: [globalThis.__testNavigationPermission ?? "777"]
          } }
        } });`;
      }
      if (id === "\0relation-test-table") {
        return `export default function Table(props) {
          return [
            "EDIT:" + props.canEdit,
            "EDIT_HANDLER:" + Boolean(props.onEdit),
            "REPLACE:" + Boolean(props.canReplace),
            "REPLACE_HANDLER:" + Boolean(props.onReplace),
            "VIEW:" + Boolean(props.onView),
            "STATUS:" + Boolean(props.onStatus),
            "CREATE:" + Boolean(props.onCreate),
            "CHANGE:" + Boolean(props.rowActions?.[0]),
            "ACTIVE:" + Boolean(props.rowActions?.[0] && (!props.rowActions[0].isVisible || props.rowActions[0].isVisible({ active: true }))),
            "INACTIVE:" + Boolean(props.rowActions?.[0] && (!props.rowActions[0].isVisible || props.rowActions[0].isVisible({ active: false }))),
            "LABEL:" + (props.rowActions?.[0]?.label ?? "")
          ].join(" ");
        }`;
      }
    },
  }],
});

after(() => server.close());

const { default: RelationCatalog } = await server.ssrLoadModule(
  "/src/shared/components/RelationCatalog.jsx",
);

test("change-code action requires role update permission", () => {
  globalThis.__testRolePermission = "444";
  try {
    const html = renderToStaticMarkup(React.createElement(RelationCatalog, {
      relationType: "role-permissions",
      parentLabel: "Rol",
      service: {},
      options: { applications: [] },
    }));
    assert.match(html, /CHANGE:false/);
  } finally {
    delete globalThis.__testRolePermission;
  }
});

test("relation tables do not expose edit or replacement actions", () => {
  for (const relationType of [
    "role-permissions",
    "role-menus",
    "role-modules",
    "module-resources",
    "menu-elements",
  ]) {
    const html = renderToStaticMarkup(React.createElement(RelationCatalog, {
      relationType,
      parentLabel: "Agrupador",
      service: {},
      options: { applications: [] },
    }));
    assert.match(html, /EDIT:false EDIT_HANDLER:false REPLACE:false REPLACE_HANDLER:false/, relationType);
    assert.match(html, /VIEW:true STATUS:true CREATE:true/, relationType);
    if (relationType === "role-permissions") {
      assert.match(html, /CHANGE:true ACTIVE:true INACTIVE:false/);
    } else if (relationType === "menu-elements") {
      assert.match(html, /CHANGE:true ACTIVE:true INACTIVE:true LABEL:Cambiar orden/);
    } else {
      assert.match(html, /CHANGE:false ACTIVE:false INACTIVE:false/, relationType);
    }
  }
});

test("change-order action requires navigation update permission", () => {
  globalThis.__testNavigationPermission = "444";
  try {
    const html = renderToStaticMarkup(React.createElement(RelationCatalog, {
      relationType: "menu-elements",
      parentLabel: "Menú",
      service: {},
      options: { applications: [] },
    }));
    assert.match(html, /CHANGE:false/);
  } finally {
    delete globalThis.__testNavigationPermission;
  }
});
