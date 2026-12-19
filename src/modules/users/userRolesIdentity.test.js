import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
after(() => server.close());

const { UserRolesIdentity } = await server.ssrLoadModule(
  "/src/modules/users/pages/UserRoles.jsx",
);

test("user identity renders the returned avatar, update date and status", () => {
  const html = renderToStaticMarkup(
    React.createElement(UserRolesIdentity, {
      user: {
        id: "one",
        full_name: "Ana Ruiz",
        email: "ana@example.test",
        avatar_url: "https://example.test/ana.png",
        updated_at: "2026-12-10T15:30:00Z",
        active: true,
      },
    }),
  );
  assert.match(html, /src="https:\/\/example\.test\/ana\.png"/);
  assert.match(html, /Ana Ruiz/);
  assert.match(html, /10\/12\/2026 - 09:30:00 UTC-6 CDMX/);
  assert.match(html, /Usuario activo/);
});

test("user identity uses initials and an unavailable date when they are absent", () => {
  const html = renderToStaticMarkup(
    React.createElement(UserRolesIdentity, {
      user: { id: "two", full_name: "Luis Ruiz", active: false },
    }),
  );
  assert.match(html, />LR<\/span>/);
  assert.match(html, /Actualizado: —/);
  assert.match(html, /Usuario inactivo/);
  assert.doesNotMatch(html, /<img/);
});
