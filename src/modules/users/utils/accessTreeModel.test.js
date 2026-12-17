import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";
import {
  AccessTreeContractError,
  buildAccessGraph,
  buildAccessTree,
  buildAccessTreeExport,
  filterAccessTree,
  flattenAccessTree,
  formatAccessTreeText,
  getAccessMetrics,
  normalizeAccessTree,
} from "./accessTreeModel.js";

const accessTreeRequests = [];
const serviceServer = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-access-tree-service",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient"))
          return "\0access-tree-test-api-client";
      },
      load(id) {
        if (id === "\0access-tree-test-api-client") {
          return `export async function apiRequest(path) {
          globalThis.__accessTreeRequests.push(path);
          return { user: { id: "user-1" }, applications: [] };
        }`;
        }
      },
    },
  ],
});
globalThis.__accessTreeRequests = accessTreeRequests;
after(async () => {
  delete globalThis.__accessTreeRequests;
  await serviceServer.close();
});

const response = {
  user: {
    id: "user-1",
    email: "admin@example.com",
    fullName: "ROOT",
  },
  applications: [
    {
      id: "app-1",
      code: "app_aim",
      name: "Identity Access Management",
      menus: [],
      roles: [
        {
          id: "role-1",
          externalName: "ADMINISTRADOR",
          internalName: "role_iam_admin",
          applicationId: "app-1",
        },
      ],
      modules: [
        {
          id: "module-1",
          externalName: "Administración IAM",
          internalName: "module_iam_administration",
          resources: [
            {
              id: "resource-1",
              externalName: "Usuarios",
              internalName: "resource_iam_users",
              permissions: [
                {
                  id: "permission-777",
                  code: "777",
                  externalName: "Acceso Total",
                  internalName: "iam_full_access",
                },
              ],
            },
            {
              id: "resource-2",
              externalName: "Roles",
              internalName: "resource_iam_roles",
              permissions: [],
            },
          ],
        },
        {
          id: "module-2",
          externalName: "Módulo sin recursos",
          resources: [],
        },
      ],
    },
    {
      id: "app-2",
      code: "app_crm",
      name: "CRM",
      menus: [],
      roles: [],
      modules: [
        {
          id: "module-3",
          externalName: "Ventas",
          resources: [
            {
              id: "resource-3",
              externalName: "Clientes",
              permissions: [
                {
                  id: "permission-777",
                  code: "777",
                  externalName: "Acceso Total",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

test("normalizes the contract without attributing effective modules to roles", () => {
  const original = structuredClone(response);
  const model = normalizeAccessTree(response);
  const tree = buildAccessTree(model);
  const graph = buildAccessGraph(model);
  const app = tree.children[0];
  const roleGroup = app.children.find((child) => child.groupType === "roles");
  const effectiveGroup = app.children.find(
    (child) => child.groupType === "effective-access",
  );

  assert.equal(roleGroup.children[0].label, "ADMINISTRADOR");
  assert.equal(roleGroup.children[0].children.length, 0);
  assert.equal(effectiveGroup.children[0].label, "Administración IAM");
  assert.deepEqual(
    graph.children[0].children.map((node) => node.type),
    ["role", "module", "module"],
  );
  assert.equal(graph.children[0].children[0].children.length, 0);
  assert.deepEqual(response, original);
});

test("calculates unique entity counts separately from permission assignments", () => {
  const model = normalizeAccessTree(response);
  assert.deepEqual(getAccessMetrics(model), {
    applications: 2,
    roles: 1,
    modules: 3,
    resources: 3,
    permissionAssignments: 2,
    distinctPermissions: 1,
  });
  assert.deepEqual(getAccessMetrics(model, "app-1"), {
    applications: 1,
    roles: 1,
    modules: 2,
    resources: 2,
    permissionAssignments: 1,
    distinctPermissions: 1,
  });
});

test("filters case-insensitively and preserves only matching branches and their ancestors", () => {
  const root = buildAccessTree(normalizeAccessTree(response));
  const filtered = filterAccessTree(root, { query: "RESOURCE_IAM_USERS" });
  const nodes = flattenAccessTree(filtered).map(({ node }) => node);

  assert.ok(nodes.some((node) => node.type === "user"));
  assert.ok(
    nodes.some(
      (node) => node.type === "application" && node.entityId === "app-1",
    ),
  );
  assert.ok(
    nodes.some(
      (node) => node.type === "resource" && node.entityId === "resource-1",
    ),
  );
  assert.ok(!nodes.some((node) => node.entityId === "app-2"));

  const permissionFilter = filterAccessTree(root, { type: "permission" });
  assert.ok(
    flattenAccessTree(permissionFilter).every(({ node }) =>
      [
        "user",
        "application",
        "group",
        "module",
        "resource",
        "permission",
      ].includes(node.type),
    ),
  );
});

test("generates unique contextual node identifiers and flags missing identifiers", () => {
  const model = normalizeAccessTree({
    user: { email: "missing-id@example.com" },
    applications: [
      {
        code: "app",
        roles: [],
        modules: [
          {
            externalName: "Módulo",
            resources: [
              {
                externalName: "Recurso",
                permissions: [
                  { code: "400", externalName: "Lectura" },
                  { code: "400", externalName: "Lectura" },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  const ids = flattenAccessTree(buildAccessTree(model)).map(
    ({ node }) => node.id,
  );
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(model.diagnostics.some(({ type }) => type === "missing-id"));
  assert.ok(model.diagnostics.some(({ type }) => type === "duplicate-id"));
  assert.equal(model.metrics.permissionAssignments, 2);
  assert.equal(model.metrics.distinctPermissions, 1);
});

test("supports valid empty users and rejects incompatible contract collections", () => {
  const empty = normalizeAccessTree({
    user: { id: "empty-user", fullName: "Sin accesos" },
    applications: [],
  });
  assert.deepEqual(empty.metrics, {
    applications: 0,
    roles: 0,
    modules: 0,
    resources: 0,
    permissionAssignments: 0,
    distinctPermissions: 0,
  });
  assert.throws(
    () => normalizeAccessTree({ user: {}, applications: {} }),
    AccessTreeContractError,
  );
  assert.throws(
    () =>
      normalizeAccessTree({
        user: { id: "user" },
        applications: [{ roles: {}, modules: [] }],
      }),
    AccessTreeContractError,
  );
});

test("exports text with roles and effective accesses kept as separate branches", () => {
  const model = normalizeAccessTree(response);
  const text = formatAccessTreeText(model, "app-1");

  assert.match(
    text,
    /Roles asignados:\n    - ADMINISTRADOR \(role_iam_admin\)/,
  );
  assert.match(text, /Accesos efectivos:\n    - Módulo: Administración IAM/);
  assert.match(text, /777 · Acceso Total/);
  assert.doesNotMatch(text, /ADMINISTRADOR.*Administración IAM/);
});

test("exports a contract-only JSON projection without unrelated sensitive fields", () => {
  const model = normalizeAccessTree({
    ...response,
    user: { ...response.user, token: "must-not-export" },
    applications: response.applications.map((application) => ({
      ...application,
      sessionToken: "must-not-export",
      menus: [
        {
          id: "menu-1",
          name: "Usuarios",
          accessToken: "must-not-export",
          items: [
            {
              id: "item-1",
              name: "Usuarios",
              route: "/usuarios",
              secret: "omit",
            },
          ],
        },
      ],
    })),
  });
  const exported = buildAccessTreeExport(model, "app-1");
  const serialized = JSON.stringify(exported);

  assert.equal(exported.exportType, "normalized-access-tree");
  assert.equal(exported.applications.length, 1);
  assert.equal(exported.applications[0].menus[0].items[0].route, "/usuarios");
  assert.doesNotMatch(serialized, /must-not-export|sessionToken|secret/);
});

test("requests the documented access-tree endpoint through the shared API client", async () => {
  const { accessTreeServices } = await serviceServer.ssrLoadModule(
    "/src/modules/users/services/accessTreeServices.js",
  );
  const result = await accessTreeServices.getAccessTree("user/id");

  assert.equal(accessTreeRequests[0], "/users/user%2Fid/access-tree");
  assert.deepEqual(result, { user: { id: "user-1" }, applications: [] });
  assert.throws(
    () => accessTreeServices.getAccessTree(""),
    /identificar el usuario/,
  );
});
