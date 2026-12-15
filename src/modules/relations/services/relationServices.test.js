import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
after(() => server.close());

const {
  menuElementsService,
  moduleResourcesService,
  roleMenusService,
  roleModulesService,
  rolePermissionsService,
  userRolesService,
} = await server.ssrLoadModule(
  "/src/modules/relations/services/relationServices.js",
);
const { getMenuOrderChange } = await server.ssrLoadModule(
  "/src/modules/relations/services/menuElementOrder.js",
);

test("validates menu order changes and identifies the element to swap", () => {
  const first = { id: "one", menu_item_id: "item-1", display_order: 0, active: true };
  const second = { id: "two", menu_item_id: "item-2", display_order: 4, active: true, menu_item_name: "Usuarios" };
  const inactive = { id: "three", menu_item_id: "item-3", display_order: 7, active: false };
  const records = [first, second, inactive];
  assert.equal(getMenuOrderChange(records, first, 4).conflict.menu_item_name, "Usuarios");
  assert.equal(getMenuOrderChange(records, first, 8).conflict, null);
  assert.equal(getMenuOrderChange(records, inactive, 8).conflict, null);
  assert.throws(() => getMenuOrderChange(records, first, 0), /ya tiene ese orden/);
  assert.throws(() => getMenuOrderChange(records, first, 7), /inactiva/);
  assert.throws(() => getMenuOrderChange(records, inactive, 4), /inactiva/);
  assert.throws(() => getMenuOrderChange(records, first, 1.5), /nuevo orden/);
  assert.throws(() => getMenuOrderChange([...records, {
    id: "four", menu_item_id: "item-4", display_order: 0, active: false,
  }], first, 4), /varias relaciones/);
});

test("updates a free menu order with an individual PATCH", async () => {
  const originalFetch = globalThis.fetch;
  const selected = { id: "relation-1", menu_item_id: "item-1", display_order: 2, active: true };
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), ...options });
    return {
      status: 200, ok: true, headers: { get: () => "application/json" },
      json: async () => requests.length === 1 ? [
        selected,
        { id: "inactive", menu_item_id: "item-2", display_order: 5, active: false },
      ] : {},
    };
  };
  try {
    await menuElementsService.changeOrder("menu/id", selected, 6);
    assert.ok(requests[0].url.endsWith("/navigation/menus/menu%2Fid/items?includeInactive=true"));
    assert.ok(requests[1].url.endsWith("/navigation/menus/menu%2Fid/items/item-1"));
    assert.equal(requests[1].method, "PATCH");
    assert.deepEqual(JSON.parse(requests[1].body), { display_order: 6 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("swaps active menu orders transactionally while preserving other active entries", async () => {
  const originalFetch = globalThis.fetch;
  const selected = { id: "relation-1", menu_item_id: "item-1", display_order: 2, active: true };
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), ...options });
    return {
      status: 200, ok: true, headers: { get: () => "application/json" },
      json: async () => requests.length === 1 ? [
        selected,
        { id: "relation-2", menu_item_id: "item-2", display_order: 7, active: true },
        { id: "relation-3", menu_item_id: "item-3", display_order: 9, active: true },
        { id: "inactive", menu_item_id: "item-4", display_order: 10, active: false },
      ] : {},
    };
  };
  try {
    await menuElementsService.changeOrder("menu", selected, 7, "relation-2");
    assert.equal(requests[1].method, "PUT");
    assert.ok(requests[1].url.endsWith("/navigation/menus/menu/items"));
    assert.deepEqual(JSON.parse(requests[1].body), { items: [
      { menu_item_id: "item-1", display_order: 7 },
      { menu_item_id: "item-2", display_order: 2 },
      { menu_item_id: "item-3", display_order: 9 },
    ] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects stale orders, inactive swaps and ambiguous or invalid menu data", async () => {
  const originalFetch = globalThis.fetch;
  const selected = { id: "relation-1", menu_item_id: "item-1", display_order: 2, active: true };
  const cases = [
    { data: [{ ...selected, display_order: 3 }], order: 4 },
    { data: [selected, { id: "other", menu_item_id: "item-2", display_order: 4, active: false }], order: 4 },
    { data: [selected, { id: "other", menu_item_id: "item-2", display_order: 4, active: true }], order: 4 },
    { data: [selected, { id: "other", menu_item_id: "item-2", display_order: "", active: true }], order: 4 },
    { data: [selected, { id: "other", menu_item_id: "item-2", display_order: 4, active: true },
      { id: "third", menu_item_id: "item-3", display_order: 4, active: false }], order: 4 },
  ];
  try {
    for (const { data, order } of cases) {
      let requests = 0;
      globalThis.fetch = async () => {
        requests += 1;
        return { status: 200, ok: true, headers: { get: () => "application/json" }, json: async () => data };
      };
      await assert.rejects(menuElementsService.changeOrder("menu", selected, order));
      assert.equal(requests, 1);
    }
    await assert.rejects(menuElementsService.changeOrder("menu", selected, -1));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("changes one permission while preserving every other active assignment", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const selected = {
    id: "assignment", resource_id: "resource-1", permission_id: "old",
    application_id: "app-1", active: true,
  };
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), ...options });
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => requests.length === 1 ? [
        selected,
        { id: "other", resource_id: "resource-2", permission_id: "keep", application_id: "app-2", active: true },
        { id: "inactive", resource_id: "resource-3", permission_id: "inactive", application_id: "app-1", active: false },
      ] : { success: true },
    };
  };
  try {
    await rolePermissionsService.changeCode("role/id", selected, "new");
    assert.equal(requests.length, 2);
    assert.ok(requests[0].url.endsWith("/roles/role%2Fid/permissions?includeInactive=true"));
    assert.ok(requests[1].url.endsWith("/roles/role%2Fid/permissions"));
    assert.equal(requests[1].method, "PUT");
    assert.deepEqual(JSON.parse(requests[1].body), { permissions: [
      { resourceId: "resource-1", permissionId: "new", applicationId: "app-1" },
      { resourceId: "resource-2", permissionId: "keep", applicationId: "app-2" },
    ] });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("refuses a stale, incomplete or ambiguous permission matrix without sending an update", async () => {
  const originalFetch = globalThis.fetch;
  const selected = {
    id: "assignment", resource_id: "resource", permission_id: "old",
    application_id: "app", active: true,
  };
  const cases = [
    [],
    [{ ...selected, permission_id: "changed" }],
    [{ ...selected, active: false }],
    [selected, { id: "other", resource_id: "other", permission_id: "keep", active: true }],
    [selected, { ...selected, id: "duplicate" }],
    [selected, { id: "unknown", active: null }],
  ];
  try {
    for (const data of cases) {
      let requests = 0;
      globalThis.fetch = async () => {
        requests += 1;
        return {
          status: 200,
          ok: true,
          headers: { get: () => "application/json" },
          json: async () => data,
        };
      };
      await assert.rejects(rolePermissionsService.changeCode("role", selected, "new"));
      assert.equal(requests, 1);
    }
    await assert.rejects(rolePermissionsService.changeCode("role", selected, "old"));
    await assert.rejects(rolePermissionsService.changeCode("role", { ...selected, active: false }, "new"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests user-role details using both encoded relationship IDs", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment-1" }),
    };
  };

  try {
    const detail = await userRolesService.getDetails("user/id", "role/id");
    assert.deepEqual(detail, { id: "assignment-1" });
    assert.ok(
      requestUrl.endsWith("/users/user%2Fid/roles/role%2Fid"),
      `Unexpected detail URL: ${requestUrl}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests menu-element detail using the menu and menu item IDs", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment", active: false }),
    };
  };

  try {
    const detail = await menuElementsService.getDetails("menu/id", "item/id");
    assert.deepEqual(detail, { id: "assignment", active: false });
    assert.ok(
      requestUrl.endsWith("/menus/menu%2Fid/menuItems/item%2Fid"),
      `Unexpected detail URL: ${requestUrl}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("propagates a failed menu-element detail request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    status: 404,
    ok: false,
    headers: { get: () => "application/json" },
    json: async () => ({ message: "Asignación no encontrada" }),
  });

  try {
    await assert.rejects(
      menuElementsService.getDetails("menu", "item"),
      /Asignación no encontrada/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests role-menu details using the role and menu IDs", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment", active: false }),
    };
  };

  try {
    const detail = await roleMenusService.getDetails("role/id", "menu/id");
    assert.deepEqual(detail, { id: "assignment", active: false });
    assert.ok(
      requestUrl.endsWith("/roles/role%2Fid/menus/menu%2Fid"),
      `Unexpected detail URL: ${requestUrl}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("propagates a failed role-menu detail request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    status: 404,
    ok: false,
    headers: { get: () => "application/json" },
    json: async () => ({ message: "Asignación no encontrada" }),
  });

  try {
    await assert.rejects(
      roleMenusService.getDetails("role", "menu"),
      /Asignación no encontrada/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests role-permission details for the selected resource", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment", active: false }),
    };
  };

  try {
    const detail = await rolePermissionsService.getDetails(
      "role/id",
      "permission/id",
      { resourceId: "resource/id & one" },
    );
    await rolePermissionsService.getDetails("role/id", "permission/id", {
      resourceId: "other-resource",
    });
    assert.deepEqual(detail, { id: "assignment", active: false });
    assert.ok(
      requests[0].endsWith(
        "/roles/role%2Fid/permissions/permission%2Fid?resourceId=resource%2Fid+%26+one",
      ),
    );
    assert.ok(requests[1].endsWith("?resourceId=other-resource"));
    assert.throws(
      () => rolePermissionsService.getDetails("role/id", "permission/id"),
      /recurso asociado/,
    );
    assert.equal(requests.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("propagates a failed role-permission detail request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    status: 404,
    ok: false,
    headers: { get: () => "application/json" },
    json: async () => ({ message: "Asignación no encontrada" }),
  });

  try {
    await assert.rejects(
      rolePermissionsService.getDetails("role", "permission", { resourceId: "resource" }),
      /Asignación no encontrada/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests module-resource details using the module and resource IDs", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment-1", active: false }),
    };
  };

  try {
    const detail = await moduleResourcesService.getDetails("module/id", "resource/id");
    assert.deepEqual(detail, { id: "assignment-1", active: false });
    assert.ok(
      requestUrl.endsWith("/modules/module%2Fid/resources/resource%2Fid"),
      `Unexpected detail URL: ${requestUrl}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("propagates a failed module-resource detail request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    status: 404,
    ok: false,
    headers: { get: () => "application/json" },
    json: async () => ({ message: "Asignación no encontrada" }),
  });

  try {
    await assert.rejects(
      moduleResourcesService.getDetails("module", "resource"),
      /Asignación no encontrada/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("requests role-module details using the role and module IDs", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  globalThis.fetch = async (url) => {
    requestUrl = String(url);
    return {
      status: 200,
      ok: true,
      headers: { get: () => "application/json" },
      json: async () => ({ id: "assignment-1", active: false }),
    };
  };

  try {
    const detail = await roleModulesService.getDetails("role/id", "module/id");
    assert.deepEqual(detail, { id: "assignment-1", active: false });
    assert.ok(
      requestUrl.endsWith("/roles/role%2Fid/modules/module%2Fid"),
      `Unexpected detail URL: ${requestUrl}`,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("propagates a failed role-module detail request", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    status: 404,
    ok: false,
    headers: { get: () => "application/json" },
    json: async () => ({ message: "Asignación no encontrada" }),
  });

  try {
    await assert.rejects(
      roleModulesService.getDetails("role", "module"),
      /Asignación no encontrada/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
