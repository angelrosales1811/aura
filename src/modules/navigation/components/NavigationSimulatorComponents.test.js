import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { normalizeNavigationSimulation } from "../utils/navigationSimulationModel.js";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "test-simulator-snackbar",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/Snackbar")) return "\0test-simulator-snackbar";
      },
      load(id) {
        if (id === "\0test-simulator-snackbar") {
          return "export function useSnackbar() { return {}; }";
        }
      },
    },
  ],
});

after(async () => {
  await server.close();
});

function createSlot(result) {
  return {
    subjectType: "user",
    subjectId: "user-1",
    roleApplicationId: "",
    applicationFilterId: "",
    applicationFilterOptions: [
      { applicationId: "app-1", label: "Administration" },
    ],
    visibleResult: result,
    state: { result, loading: false, error: null },
    roles: [],
    rolesLoading: false,
    rolesError: null,
    setApplicationFilterId() {},
    setSubjectType() {},
    setSubjectId() {},
    setRoleApplicationId() {},
    run() {},
    clear() {},
    snapshot() {
      return {};
    },
    restore() {},
    swapWith() {},
  };
}

test("renders a read-only navigation preview with subject identity and routes as text", async () => {
  const { default: NavigationSimulationPane } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationSimulationPane.jsx",
  );
  const result = normalizeNavigationSimulation(
    [
      {
        id: "menu-1",
        applicationId: "app-1",
        name: "Administration",
        icon: "settings",
        items: [
          {
            id: "item-1",
            name: "Users",
            route: "/users",
            icon: "users",
          },
        ],
      },
    ],
    "user",
    "user-1",
  );
  const html = renderToStaticMarkup(
    createElement(NavigationSimulationPane, {
      idPrefix: "simulator-test",
      title: "Simulación",
      slot: createSlot(result),
      users: [
        {
          id: "user-1",
          fullName: "Example User",
          email: "example@example.test",
        },
      ],
      applications: [{ id: "app-1", name: "Administration", code: "ADM" }],
      onCopy() {},
      onExport() {},
    }),
  );

  assert.match(html, /Example User/);
  assert.match(html, /example@example\.test/);
  assert.match(html, /UUID user-1/);
  assert.match(html, /\/users/);
  assert.match(html, /Menús simulados/);
  assert.doesNotMatch(html, /aria-label="Expandir Administration"/);
  assert.doesNotMatch(html, /navigation-preview__nested-items/);
  assert.doesNotMatch(html, /<a(?:\s|>)/i);
});

test("keeps multi-item menus expandable and highlights a hidden single item", async () => {
  const { default: NavigationSidebarPreview } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationSidebarPreview.jsx",
  );
  const result = normalizeNavigationSimulation(
    [
      {
        id: "single",
        applicationId: "app-1",
        name: "Directo",
        items: [{ id: "one", name: "Oculto", route: "/directo" }],
      },
      {
        id: "multiple",
        applicationId: "app-1",
        name: "Agrupado",
        items: [
          { id: "two", name: "Dos", route: "/dos" },
          { id: "three", name: "Tres", route: "/tres" },
        ],
      },
    ],
    "user",
    "user-1",
  );
  const html = renderToStaticMarkup(
    createElement(NavigationSidebarPreview, {
      simulation: result,
      onCopy() {},
      highlightedEntityKey: result.menus[0].items[0].entityKey,
    }),
  );

  assert.match(
    html,
    /navigation-preview__menu is-selected is-difference-highlight/,
  );
  assert.doesNotMatch(html, /aria-label="Expandir Directo"/);
  assert.match(html, /aria-label="Expandir Agrupado"/);
  assert.match(html, /Ruta<\/dt><dd>.*?\/directo/);
  assert.match(html, /Oculto/);
  assert.doesNotMatch(html, /<a(?:\s|>)/i);
});

test("renders simulator and comparator as tabs while keeping both views mounted", async () => {
  const { default: NavigationSimulator } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/NavigationSimulator.jsx",
  );
  const html = renderToStaticMarkup(createElement(NavigationSimulator));

  assert.match(html, /role="tablist"/);
  assert.match(
    html,
    /role="tab" aria-selected="true"[^>]*>Simulador<\/button>/,
  );
  assert.match(
    html,
    /role="tab" aria-selected="false"[^>]*>Comparador<\/button>/,
  );
  assert.match(html, /role="tabpanel" aria-labelledby="[^"]+-tab-simulator"/);
  assert.match(html, /class="navigation-simulator__view" hidden=""/);
  assert.match(html, /Simulación A/);
  assert.match(html, /Simulación B/);
});
