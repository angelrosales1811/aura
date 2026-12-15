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
