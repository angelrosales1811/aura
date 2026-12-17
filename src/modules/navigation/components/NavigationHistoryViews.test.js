import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
  plugins: [
    {
      name: "history-page-test",
      enforce: "pre",
      resolveId(source) {
        if (source.endsWith("/Snackbar")) return "\0history-snackbar-test";
        if (source.endsWith("/useNavigationHistory"))
          return "\0history-hook-test";
      },
      load(id) {
        if (id === "\0history-snackbar-test")
          return "export function useSnackbar() { return {}; }";
        if (id === "\0history-hook-test")
          return `export default function useNavigationHistory() {
          return { state: { loading: false, error: null, data: null, progress: null }, refresh() {} };
        }`;
      },
    },
  ],
});
after(async () => {
  await server.close();
});

test("renders history rows using catalog cells and the read-only view action", async () => {
  const { AuditTable } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditTable, {
      events: [
        {
          id: "453",
          action: "VIEW_NAVIGATION_HISTORY",
          entityName: "menus",
          applicationId: "app-12345678901234567890",
          userId: "user-1",
          success: false,
          createdAt: "2026-12-16T00:00:00Z",
        },
      ],
      applications: [{ id: "app-12345678901234567890", name: "Aplicación" }],
      users: [{ id: "user-1", name: "Usuario" }],
      visibleColumns: [
        "id",
        "createdAt",
        "action",
        "entityName",
        "recordId",
        "userId",
        "applicationId",
        "success",
      ],
      onSelect() {},
    }),
  );
  assert.match(html, /table-container generic-entity-table/);
  assert.match(html, /catalog-cell-value--truncated/);
  assert.match(html, /catalog-actions-column/);
  assert.match(html, /catalog-action--view/);
  assert.match(html, /Consultar evento 453/);
  assert.match(html, /Fallido/);
  assert.match(html, /Aplicación/);
  assert.doesNotMatch(html, />Copiar<\/button>/);
});

test("keeps catalog cells disabled for short values and opens truncated or copyable identifiers", async () => {
  const { default: CatalogCellValue } = await server.ssrLoadModule(
    "/src/shared/components/CatalogCellValue.jsx",
  );
  const render = (props) =>
    renderToStaticMarkup(
      createElement(CatalogCellValue, { ...props, onOpen() {} }),
    );
  assert.match(render({ value: "breve" }), /disabled=""/);
  assert.match(render({ value: "a".repeat(25) }), /a{20}\.\.\./);
  assert.doesNotMatch(
    render({ value: "123", alwaysOpen: true }),
    /disabled=""/,
  );
  assert.match(render({ value: null, alwaysOpen: true }), /disabled=""/);
});

test("shows simulation subject separately from executor and result", async () => {
  const { AuditSimulationActivity } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditSimulationActivity, {
      events: [
        {
          id: "418",
          action: "SIMULATE_ROLE_MENU",
          userId: "actor-uuid",
          newValues: { simulatedRoleId: "role-uuid" },
          success: false,
        },
      ],
      onSelect() {},
      onCopy() {},
    }),
  );
  assert.match(html, /actor-uuid/);
  assert.match(html, /role-uuid/);
  assert.match(html, /Rol simulado/);
  assert.match(html, /Fallido/);
});

test("renders a shared record timeline with chronological events and real transitions", async () => {
  const { AuditTimeline } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const events = [
    {
      id: "356",
      entityName: "menu_menu_item",
      recordId: "8675aa93-f674-4e5e-bf31-518cce583b8d",
      action: "DEACTIVATE",
      createdAt: "2026-12-14T22:30:00Z",
      oldValues: { active: true },
      newValues: { active: false },
      success: true,
    },
    {
      id: "357",
      entityName: "menu_menu_item",
      recordId: "8675aa93-f674-4e5e-bf31-518cce583b8d",
      action: "ACTIVATE",
      createdAt: "2026-12-14T22:31:00Z",
      oldValues: { active: false },
      newValues: { active: true },
      success: true,
    },
  ];
  const html = renderToStaticMarkup(
    createElement(AuditTimeline, {
      events,
      ascending: false,
      onOrderChange() {},
      onSelect() {},
      onCopy() {},
    }),
  );

  assert.match(html, /Entidad · menu_menu_item/);
  assert.match(html, /8675aa93-f674-4e5e-bf31-518cce583b8d/);
  assert.ok(html.indexOf("#357") < html.indexOf("#356"));
  assert.match(html, /ACTIVATE/);
  assert.match(html, /Inactivo → Activo/);
  assert.match(html, /Activo → Inactivo/);
  assert.match(html, /Inspeccionar/);
  assert.match(html, /no representa el historial completo/);
});

test("does not imply a common record when timeline events have different identities", async () => {
  const { AuditTimeline } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditTimeline, {
      events: [
        { id: "1", entityName: "menus", recordId: "a", action: "UPDATE" },
        { id: "2", entityName: "menus", recordId: "b", action: "ACTIVATE" },
      ],
      ascending: true,
      onOrderChange() {},
      onSelect() {},
      onCopy() {},
    }),
  );

  assert.match(html, /varias entidades o registros/);
  assert.match(html, /Transición no disponible/);
  assert.doesNotMatch(html, /Entidad · menus/);
});

test("shows functional and metadata changes without treating simulation data as a write", async () => {
  const { AuditComparison } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const props = { onCopy() {}, itemNames: {} };
  const change = renderToStaticMarkup(
    createElement(AuditComparison, {
      ...props,
      event: {
        id: "1",
        action: "UPDATE",
        oldValues: { active: true, updated_at: "a" },
        newValues: { active: false, updated_at: "b" },
      },
    }),
  );
  const simulation = renderToStaticMarkup(
    createElement(AuditComparison, {
      ...props,
      event: {
        id: "2",
        action: "SIMULATE_ROLE_MENU",
        oldValues: null,
        newValues: { simulatedRoleId: "role" },
      },
    }),
  );
  assert.match(change, /Cambios funcionales observables: 1/);
  assert.match(change, /Cambios de metadatos: 1/);
  assert.doesNotMatch(change, /Exportar JSON|Exportar TXT/);
  assert.match(simulation, /no permite afirmar cambios funcionales/);
  assert.doesNotMatch(simulation, /Cambios funcionales observables:/);
});

test("initially shows the application selector without the remaining history controls", async () => {
  const { default: NavigationHistory } = await server.ssrLoadModule(
    "/src/modules/navigation/pages/NavigationHistory.jsx",
  );
  const html = renderToStaticMarkup(createElement(NavigationHistory));
  assert.match(html, /Seleccione una aplicación/);
  assert.doesNotMatch(
    html,
    /Historial General|Línea de Tiempo|TODOS|Exportar tabla a Excel/,
  );
});

test("shows catalog controls and action options after selecting an application", async () => {
  const { AuditFilters } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryControls.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditFilters, {
      applicationId: "app-1",
      action: "UPDATE",
      actions: ["CREATE", "UPDATE"],
      applications: [{ id: "app-1", name: "Aplicación de prueba" }],
      hasData: true,
      search: "",
      result: "all",
      visibleColumns: ["id", "action"],
      maxCharacters: 20,
      onApplicationChange() {},
      onAction() {},
      onRefresh() {},
      onExport() {},
      onSearch() {},
      onResult() {},
      onVisibleColumns() {},
      onMaxCharacters() {},
    }),
  );

  assert.match(html, /TODOS/);
  assert.ok(html.indexOf("TODOS") < html.indexOf("CREATE"));
  assert.match(html, /value="UPDATE" selected=""/);
  assert.match(html, /Aplicación de prueba/);
  assert.match(html, /catalog-refresh tooltip catalog-icon-action/);
  assert.match(html, /catalog-export-button tooltip catalog-icon-action/);
  assert.match(html, /Exportar tabla a Excel/);
  assert.match(html, /Buscar registros/);
  assert.match(html, /Columnas \(2\/8\)/);
  assert.match(html, /Resultado/);
  assert.match(html, /Caracteres/);
  assert.doesNotMatch(html, /Exportar JSON|Exportar TXT/);
});

test("filters the complete application history by action, result and visible values", async () => {
  const { filterHistoryEvents } = await server.ssrLoadModule(
    "/src/modules/navigation/utils/navigationHistoryColumns.js",
  );
  const events = [
    {
      id: "1",
      action: "UPDATE",
      applicationId: "a",
      userId: "u",
      success: true,
      oldValues: { token: "secret" },
    },
    {
      id: "2",
      action: "UPDATE",
      applicationId: "a",
      userId: "u",
      success: false,
    },
    {
      id: "3",
      action: "CREATE",
      applicationId: "a",
      userId: "u",
      success: false,
    },
  ];
  const applications = [{ id: "a", name: "Aplicación" }];
  const users = [{ id: "u", name: "Operador" }];
  const filter = (params) =>
    filterHistoryEvents(
      events,
      { action: "", search: "", result: "all", ...params },
      applications,
      users,
    );
  assert.deepEqual(
    filter({ action: "UPDATE", result: "false", search: "operador" }).map(
      (event) => event.id,
    ),
    ["2"],
  );
  assert.equal(filter({ search: "secret" }).length, 0);
  assert.deepEqual(
    filter({ search: "CREATE" }).map((event) => event.id),
    ["3"],
  );
});

test("shows only selected columns and respects the character limit", async () => {
  const { AuditTable } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditTable, {
      events: [{ id: "123456789", action: "UPDATE", success: true }],
      applications: [],
      users: [],
      visibleColumns: ["id"],
      maxCharacters: 4,
      onSelect() {},
    }),
  );
  assert.match(html, /1234\.\.\./);
  assert.match(html, /aria-sort="none"/);
  assert.match(html, /class="catalog-sort/);
  assert.doesNotMatch(html, /<th[^>]*>Acción<\/th>/);
});

test("defaults to five sortable columns and shows nested sort priorities", async () => {
  const { AuditTable } = await server.ssrLoadModule(
    "/src/modules/navigation/components/NavigationHistoryViews.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(AuditTable, {
      events: [],
      applications: [],
      users: [],
      onSelect() {},
      onSort() {},
      sorts: [
        { column: "action", direction: "asc" },
        { column: "id", direction: "desc" },
      ],
    }),
  );
  assert.equal((html.match(/class="catalog-sort /g) ?? []).length, 5);
  assert.match(html, /Prioridad 1: ascendente/);
  assert.match(html, /Prioridad 2: descendente/);
  assert.doesNotMatch(html, /Usuario ejecutor|Aplicación|Registro/);
});

test("exports filtered rows as a spreadsheet without audit payloads", async () => {
  const { navigationHistoryExportRows } = await server.ssrLoadModule(
    "/src/modules/navigation/utils/navigationHistoryExport.js",
  );
  const { createXlsxArchive } =
    await import("../../../shared/utils/createXlsxArchive.js");
  const { unzipSync, strFromU8 } = await import("fflate");
  const events = [
    {
      id: "1",
      action: "UPDATE",
      applicationId: "a",
      userId: "u",
      success: true,
      oldValues: { token: "secret-old" },
    },
    {
      id: "2",
      action: "UPDATE",
      applicationId: "a",
      userId: "u",
      success: false,
      newValues: { token: "secret-new" },
    },
  ];
  const rows = navigationHistoryExportRows(
    events,
    [{ id: "a", name: "Aplicación" }],
    [{ id: "u", name: "Usuario" }],
  );
  const files = unzipSync(await createXlsxArchive(rows, "Historial"));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(sheet, /Usuario ejecutor/);
  assert.match(sheet, /Aplicación \(a\)/);
  assert.match(sheet, /Fallido/);
  assert.equal((sheet.match(/<row /g) ?? []).length, 3);
  assert.doesNotMatch(sheet, /secret-old|secret-new/);
  const selectedRows = navigationHistoryExportRows(
    events,
    [],
    [],
    ["id", "success"],
  );
  assert.deepEqual(selectedRows, [
    ["ID", "Resultado"],
    ["1", "Exitoso"],
    ["2", "Fallido"],
  ]);
});

test("exports filtered records in nested sort order using the selected columns", async () => {
  const { sortCatalogRows } =
    await import("../../../shared/utils/catalogSorting.js");
  const { navigationHistorySortValue, filterHistoryEvents } =
    await server.ssrLoadModule(
      "/src/modules/navigation/utils/navigationHistoryColumns.js",
    );
  const { navigationHistoryExportRows } = await server.ssrLoadModule(
    "/src/modules/navigation/utils/navigationHistoryExport.js",
  );
  const events = [
    { id: "2", action: "UPDATE", entityName: "A", success: true },
    { id: "12", action: "UPDATE", entityName: "A", success: true },
    { id: "3", action: "UPDATE", entityName: "B", success: false },
  ];
  const filtered = filterHistoryEvents(
    events,
    { action: "", search: "", result: "true" },
    [],
    [],
  );
  const sorted = sortCatalogRows(
    filtered,
    [
      { column: "entityName", direction: "asc" },
      { column: "id", direction: "desc" },
    ],
    (event, column) => navigationHistorySortValue(event, column, [], []),
  );
  assert.deepEqual(
    navigationHistoryExportRows(sorted, [], [], ["id", "entityName"]),
    [
      ["ID", "Entidad"],
      ["12", "A"],
      ["2", "A"],
    ],
  );
});
