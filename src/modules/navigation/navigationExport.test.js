import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { strFromU8, unzipSync } from "fflate";

globalThis.__navigationExportRequests = [];
const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "navigation-export-test",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/apiClient")) return "\0navigation-export-api";
        if (source.endsWith("/Snackbar")) return "\0navigation-export-snackbar";
      },
      load(id) {
        if (id === "\0navigation-export-api")
          return `
        export function apiRequest(path, options) {
          globalThis.__navigationExportRequests.push({ path, options });
          return Promise.resolve(globalThis.__navigationExportResponse);
        }
        export function normalizeCollection(data) { return data; }
      `;
        if (id === "\0navigation-export-snackbar")
          return "export function useSnackbar() { return {}; }";
      },
    },
  ],
});

after(async () => {
  delete globalThis.__navigationExportRequests;
  delete globalThis.__navigationExportResponse;
  await server.close();
});

test("requests both documented export shapes with filters and cancellation", async () => {
  const { getNavigationExport } = await server.ssrLoadModule(
    "/src/modules/navigation/services/navigationExportService.js",
  );
  const controller = new AbortController();
  const filters = {
    user_id: "user-1",
    startDate: "2026-12-01T06:00:00.000Z",
    endDate: "2027-01-01T06:00:00.000Z",
    ignored: "ignored",
  };
  globalThis.__navigationExportResponse = {
    menus: [{ id: "menu" }],
    menuItems: [],
    menuItemAssociations: [],
    roleMenus: [],
  };
  await getNavigationExport(filters, { signal: controller.signal });
  let request = globalThis.__navigationExportRequests.at(-1);
  assert.deepEqual(
    Object.fromEntries(new URLSearchParams(request.path.split("?")[1])),
    {
      startDate: filters.startDate,
      endDate: filters.endDate,
      user_id: filters.user_id,
    },
  );
  assert.equal(request.options.signal, controller.signal);
  globalThis.__navigationExportResponse = {
    format: "csv",
    rows: 1,
    data: [{ roleId: "role" }],
    menuItemAssociations: [],
  };
  await getNavigationExport(filters, {
    format: "csv",
    signal: controller.signal,
  });
  request = globalThis.__navigationExportRequests.at(-1);
  assert.equal(
    new URLSearchParams(request.path.split("?")[1]).get("format"),
    "csv",
  );
  globalThis.__navigationExportResponse = { format: "csv", data: [] };
  await assert.rejects(
    getNavigationExport(filters, { format: "csv" }),
    /incompatible/,
  );
  globalThis.__navigationExportResponse = {
    menus: [],
    menuItems: [],
    menuItemAssociations: [],
  };
  await assert.rejects(getNavigationExport(filters), /incompatible/);
});

test("archives each collection as escaped CSV and neutralizes spreadsheet formulas", async () => {
  const { createCsvArchive } = await server.ssrLoadModule(
    "/src/shared/utils/createCsvArchive.js",
  );
  const archive = unzipSync(
    await createCsvArchive({
      asignaciones: [
        { name: 'Texto, "prueba"', value: "=1+1" },
        { name: "otro", extra: "línea\n2" },
      ],
      asociaciones: [{ description: " @comando", active: true }],
    }),
  );
  assert.deepEqual(Object.keys(archive).sort(), [
    "asignaciones.csv",
    "asociaciones.csv",
  ]);
  const assignments = strFromU8(archive["asignaciones.csv"]);
  assert.match(assignments, /"name","value","extra"/);
  assert.match(assignments, /"Texto, ""prueba""","'=1\+1",""/);
  assert.match(assignments, /"línea\n2"/);
  assert.match(strFromU8(archive["asociaciones.csv"]), /"' @comando","true"/);
});

test("export page initially renders only the user query", async () => {
  const { default: Export } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/Export.jsx",
  );
  const html = renderToStaticMarkup(createElement(Export));
  assert.match(html, /Seleccione un usuario/);
  assert.doesNotMatch(
    html,
    /Fecha inicio|Enviar consulta|Controles de resultados|Contenido de la exportación/,
  );
});

test("nested records show icons, names, states and safe fallbacks for missing relations", async () => {
  const { ExportRecordTable } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/Export.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(ExportRecordTable, {
      collectionKey: "menuItemAssociations",
      collectionLabel: "Asociaciones",
      menus: [],
      menuItems: [
        { id: "item-1", external_name: "Administración", icon: "home" },
      ],
      records: [
        { id: "association-1", menuItemId: "item-1", active: true },
        {
          id: "association-2",
          menuItemId: "missing",
          description: "Relación sin elemento",
          active: false,
        },
        { id: "association-3" },
      ],
    }),
  );
  assert.match(html, /aria-label="Registros de Asociaciones"/);
  assert.match(html, /lucide-house/);
  assert.match(html, /Administración/);
  assert.match(html, /Relación sin elemento/);
  assert.match(html, /association-3/);
  assert.match(html, />Activo</);
  assert.match(html, />Inactivo</);
  assert.match(html, /No disponible/);
});

test("each entity provides its own initially closed accessible accordion", async () => {
  const { ExportCollectionTable } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/Export.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(ExportCollectionTable, {
      data: { menus: [], menuItems: [] },
      summaries: [
        {
          key: "menus",
          label: "Menús",
          description: "Catálogo",
          records: [{ id: "menu-1" }],
        },
        {
          key: "menuItems",
          label: "Elementos de menú",
          description: "Rutas",
          records: [],
        },
      ],
    }),
  );
  assert.equal((html.match(/aria-expanded="false"/g) ?? []).length, 2);
  assert.match(html, /Mostrar registros de Menús/);
  assert.match(html, /Mostrar registros de Elementos de menú/);
  assert.match(html, /Sin registros/);
});

test("filtered summaries retain records and find related names", async () => {
  const { getExportSummaries } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/Export.jsx",
  );
  const association = { id: "association-1", menuItemId: "item-1", active: true };
  const data = {
    menus: [],
    menuItems: [{ id: "item-1", external_name: "Módulos", active: true }],
    menuItemAssociations: [
      association,
      { id: "association-2", menuItemId: "item-1", active: false },
    ],
    roleMenus: [],
  };
  const summaries = getExportSummaries(
    data,
    "menuItemAssociations",
    "módulos",
    "true",
  );
  assert.equal(summaries.length, 1);
  assert.deepEqual(summaries[0].records, [association]);
});
