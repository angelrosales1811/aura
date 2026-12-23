import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

const menus = [
  {
    id: "single",
    name: "Menú directo",
    icon: "settings",
    items: [{ id: "one", name: "Elemento oculto", route: "/directo" }],
  },
  {
    id: "multiple",
    name: "Menú agrupado",
    items: [
      { id: "two", name: "Dos", route: "/dos" },
      { id: "three", name: "Tres", route: "/tres" },
    ],
  },
  { id: "empty", name: "Menú vacío", items: [] },
  {
    id: "missing-route",
    name: "Sin ruta",
    items: [{ id: "four", name: "Sin destino", route: "" }],
  },
];
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-sidebar-menu-store",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/services/menu/menuStore"))
          return "\0test-menu-store";
        if (source.endsWith("/services/auth/authStore"))
          return "\0test-auth-store";
      },
      load(id) {
        if (id === "\0test-menu-store") {
          return `import { create } from "zustand"; export const useMenuStore = create(() => ({ menus: ${JSON.stringify(menus)} }));`;
        }
        if (id === "\0test-auth-store") {
          return `export const useAuthStore = (selector) => selector(globalThis.__sidebarAuthState);`;
        }
      },
    },
  ],
});
const originalWindow = globalThis.window;
globalThis.__sidebarAuthState = { sessionStatus: "checking" };
globalThis.window = { innerWidth: 1200 };

after(async () => {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  delete globalThis.__sidebarAuthState;
  await server.close();
});

test("renders a single-item menu as its active route and preserves grouped menus", async () => {
  const { default: Sidebar } = await server.ssrLoadModule(
    "/src/components/layout/Sidebar.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/directo"] },
      createElement(Sidebar),
    ),
  );

  assert.match(
    html,
    /<a[^>]*class="sidebar-link sidebar-group-btn active"[^>]*href="\/directo"/,
  );
  assert.match(html, /Menú directo/);
  assert.doesNotMatch(html, /Elemento oculto/);
  assert.match(html, /aria-expanded="false"[^>]*>.*?Menú agrupado/);
  assert.match(html, /aria-expanded="false"[^>]*>.*?Menú vacío/);
  assert.match(html, /disabled="" title="Ruta del elemento no disponible"/);
  assert.doesNotMatch(html, /Sin destino/);
});

test("muestra Inicio solo cuando no hay una sesión autenticada", async () => {
  const { default: Sidebar } = await server.ssrLoadModule(
    "/src/components/layout/Sidebar.jsx",
  );
  const render = () => renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(Sidebar)),
  );
  globalThis.__sidebarAuthState = { sessionStatus: "unauthenticated" };
  assert.match(render(), />Inicio</);
  globalThis.__sidebarAuthState = { sessionStatus: "authenticated", user: { roles: [] } };
  assert.doesNotMatch(render(), />Inicio</);
  assert.match(render(), /Cerrar Sesión/);
});
