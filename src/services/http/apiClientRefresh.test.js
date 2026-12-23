import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

globalThis.__refreshTestState = {};
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-refresh-store",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/auth/authStore")) return "\0refresh-test-store";
      },
      load(id) {
        if (id === "\0refresh-test-store") {
          return `export const useAuthStore = {
          getState: () => globalThis.__refreshTestState,
          setState: (value) => Object.assign(globalThis.__refreshTestState, value),
        };`;
        }
      },
    },
  ],
});

after(async () => {
  delete globalThis.__refreshTestState;
  await server.close();
});

test("una sesión vigente sigue renovándose y reintentando la solicitud", async () => {
  const { apiRequest } = await server.ssrLoadModule(
    "/src/services/http/apiClient.js",
  );
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.__refreshTestState = {
    token: "old-token",
    refreshToken: "old-refresh",
    logout() {
      assert.fail("La sesión sigue vigente");
    },
  };
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith("/auth/refresh")) {
      return new Response(JSON.stringify({ accessToken: "renewed-token" }), {
        headers: { "content-type": "application/json" },
      });
    }
    if (calls.length === 1) return new Response("", { status: 401 });
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "content-type": "application/json" },
    });
  };
  try {
    assert.deepEqual(await apiRequest("/test", { showGlobalLoading: false }), {
      ok: true,
    });
    assert.equal(globalThis.__refreshTestState.token, "renewed-token");
    assert.equal(
      calls[2].options.headers.get("Authorization"),
      "Bearer renewed-token",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

for (const replacement of [
  { name: "una sesión cerrada", token: null, refreshToken: null },
  {
    name: "una sesión nueva",
    token: "new-session",
    refreshToken: "new-refresh",
  },
]) {
  test(`una renovación tardía no sustituye ${replacement.name}`, async () => {
    const { apiRequest } = await server.ssrLoadModule(
      "/src/services/http/apiClient.js",
    );
    const originalFetch = globalThis.fetch;
    let resolveRefresh;
    let markRefreshStarted;
    const refreshStarted = new Promise((resolve) => {
      markRefreshStarted = resolve;
    });
    let logoutCount = 0;
    globalThis.__refreshTestState = {
      token: "old-token",
      refreshToken: "old-refresh",
      logout() {
        logoutCount += 1;
      },
    };
    globalThis.fetch = (url) => {
      if (String(url).endsWith("/auth/refresh")) {
        markRefreshStarted();
        return new Promise((resolve) => {
          resolveRefresh = resolve;
        });
      }
      return Promise.resolve(new Response("", { status: 401 }));
    };

    try {
      const request = apiRequest("/test", { showGlobalLoading: false });
      await refreshStarted;
      Object.assign(globalThis.__refreshTestState, {
        token: replacement.token,
        refreshToken: replacement.refreshToken,
      });
      resolveRefresh(
        new Response(
          JSON.stringify({
            accessToken: "late-token",
            refreshToken: "late-refresh",
          }),
          { headers: { "content-type": "application/json" } },
        ),
      );
      await assert.rejects(request, { status: 401 });
      assert.equal(globalThis.__refreshTestState.token, replacement.token);
      assert.equal(
        globalThis.__refreshTestState.refreshToken,
        replacement.refreshToken,
      );
      assert.equal(logoutCount, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}
