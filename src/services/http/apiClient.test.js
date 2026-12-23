import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
after(() => server.close());

const { getPendingRequestCount } = await server.ssrLoadModule(
  "/src/services/http/requestTracker.js",
);
const { usersService } = await server.ssrLoadModule(
  "/src/modules/administration/services/catalogServices.js",
);
const { userRolesService } = await server.ssrLoadModule(
  "/src/modules/relations/services/relationServices.js",
);
const { logout } = await server.ssrLoadModule(
  "/src/modules/auth/authService.js",
);

test("local loading bypasses the blocking tracker without changing HTTP behavior", async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = (url, options) =>
    new Promise((resolve) => requests.push({ url, options, resolve }));

  try {
    const controller = new AbortController();
    const localOptions = {
      signal: controller.signal,
      showGlobalLoading: false,
    };
    const search = usersService.getAll({ search: "root" }, localOptions);
    const profile = usersService.getById("one", localOptions);
    const roles = userRolesService.getAll("one", localOptions);
    assert.equal(getPendingRequestCount(), 0);
    assert.equal(requests.length, 3);
    for (const request of requests) {
      assert.equal(request.options.signal, controller.signal);
      assert.equal("showGlobalLoading" in request.options, false);
      request.resolve(
        new Response(JSON.stringify([]), {
          headers: { "content-type": "application/json" },
        }),
      );
    }
    await Promise.all([search, profile, roles]);

    const blocking = usersService.getAll();
    assert.equal(getPendingRequestCount(), 1);
    requests[3].resolve(
      new Response(JSON.stringify([]), {
        headers: { "content-type": "application/json" },
      }),
    );
    await blocking;
    assert.equal(getPendingRequestCount(), 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("el cierre automático puede evitar el bloqueo global y admite cancelación", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = (url, options) =>
    new Promise((resolve) => {
      request = { url, options, resolve };
    });
  try {
    const controller = new AbortController();
    const closing = logout("test-token", {
      signal: controller.signal,
      showGlobalLoading: false,
    });
    assert.equal(getPendingRequestCount(), 0);
    assert.equal(request.options.signal, controller.signal);
    request.resolve(
      new Response(JSON.stringify({}), {
        headers: { "content-type": "application/json" },
      }),
    );
    await closing;
  } finally {
    globalThis.fetch = originalFetch;
  }
});
