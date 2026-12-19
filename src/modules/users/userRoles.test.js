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
      name: "test-user-roles-auth",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/authStore")) return "\0user-roles-test-auth";
      },
      load(id) {
        if (id === "\0user-roles-test-auth") {
          return "export const useAuthStore = { getState: () => ({ token: null, refreshToken: null }) };";
        }
      },
    },
  ],
});
after(() => server.close());

const { usersService } = await server.ssrLoadModule(
  "/src/modules/administration/services/catalogServices.js",
);
const { userRolesService } = await server.ssrLoadModule(
  "/src/modules/relations/services/relationServices.js",
);
const {
  default: UserSelector,
  findUserByEmail,
  isUserSearchTermValid,
  userOptionLabel,
} = await server.ssrLoadModule(
  "/src/modules/users/components/UserSelector.jsx",
);

test("user search and role assignments pass filters and cancellation to existing services", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const controller = new AbortController();
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), signal: options.signal });
    return new Response(JSON.stringify([{ id: "one" }]), {
      headers: { "content-type": "application/json" },
    });
  };
  try {
    assert.deepEqual(
      await usersService.getAll(
        { search: "ana@example.test" },
        { signal: controller.signal, strict: true },
      ),
      [{ id: "one" }],
    );
    assert.deepEqual(
      await usersService.getAll(
        { search: "root" },
        { signal: controller.signal, strict: true },
      ),
      [{ id: "one" }],
    );
    assert.deepEqual(
      await userRolesService.getAll("user/id", {
        signal: controller.signal,
        strict: true,
      }),
      [{ id: "one" }],
    );
    assert.match(
      calls[0].url,
      /\/users\?includeInactive=true&search=ana%40example\.test$/,
    );
    assert.match(calls[1].url, /\/users\?includeInactive=true&search=root$/);
    assert.match(
      calls[2].url,
      /\/users\/user%2Fid\/roles\?includeInactive=true$/,
    );
    assert.equal(calls[0].signal, controller.signal);
    assert.equal(calls[1].signal, controller.signal);
    assert.equal(calls[2].signal, controller.signal);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("strict collections reject malformed responses without changing existing defaults", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ unexpected: true }), {
      headers: { "content-type": "application/json" },
    });
  try {
    await assert.rejects(
      usersService.getAll({}, { strict: true }),
      /colección válida/,
    );
    await assert.rejects(
      userRolesService.getAll("user", { strict: true }),
      /colección válida/,
    );
    assert.deepEqual(await userRolesService.getAll("user"), []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("user selector enables remote search without changing existing consumers", () => {
  const props = {
    id: "user",
    users: [{ id: "1", full_name: "Ana Ruiz", email: "ana@example.test" }],
    selectedUserId: "",
    onChange() {},
  };
  const original = renderToStaticMarkup(
    React.createElement(UserSelector, props),
  );
  const searchable = renderToStaticMarkup(
    React.createElement(UserSelector, {
      ...props,
      search: {
        value: "ana",
        onChange() {},
        onSelect() {},
        minimumCharacters: 4,
      },
    }),
  );
  assert.match(original, /Usuario/);
  assert.doesNotMatch(
    searchable,
    /Buscar por nombre o correo|>Usuario<\/label>/,
  );
  assert.match(searchable, /role="combobox"/);
  assert.match(searchable, /Escribe al menos 4 caracteres/);
  assert.equal(userOptionLabel(props.users[0]), "ana@example.test — Ana Ruiz");
});

test("user search starts at four trimmed characters, including the exact threshold", () => {
  for (const term of ["", "r", "ro", "roo", "   "]) {
    assert.equal(isUserSearchTermValid(term), false, term);
  }
  assert.equal(isUserSearchTermValid("root"), true);
  assert.equal(isUserSearchTermValid(" root "), true);
  assert.equal(isUserSearchTermValid("roots"), true);
});

test("email-based user selection requires an exact case-insensitive email match", () => {
  const users = [
    { id: "partial", email: "ana@example.test" },
    { id: "exact", email: "ANA.RUIZ@example.test" },
  ];
  assert.equal(findUserByEmail(users, " ana.ruiz@EXAMPLE.test "), users[1]);
  assert.equal(findUserByEmail(users, "ana@example.test"), users[0]);
  assert.equal(findUserByEmail(users, "ruiz@example.test"), null);
});
