import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});

after(async () => {
  await server.close();
});

test("muestra el periodo aplicado y la hora de actualización en Ciudad de México", async () => {
  const { dashboardPeriodLabel, dashboardUpdatedLabel } =
    await server.ssrLoadModule("/src/modules/monitoring/pages/Dashboard.jsx");
  const now = new Date("2026-12-23T05:00:00.000Z");
  assert.equal(
    dashboardPeriodLabel(
      { startDate: "2026-12-22", endDate: "2026-12-22" },
      now,
    ),
    "Datos de HOY",
  );
  assert.equal(
    dashboardPeriodLabel(
      { startDate: "2026-12-01", endDate: "2026-12-20" },
      now,
    ),
    "Datos de: 01/12/2026 al 20/12/2026",
  );
  assert.equal(
    dashboardUpdatedLabel(now),
    "Actualizado al día 22/12/2026 23:00 CDMX",
  );
});

test("el panel inicial carga hoy en ambos filtros y mantiene los hallazgos colapsados", async () => {
  const { default: Dashboard, DashboardFindings } = await server.ssrLoadModule(
    "/src/modules/monitoring/pages/Dashboard.jsx",
  );
  const { todayUtcMinus6 } = await server.ssrLoadModule(
    "/src/shared/utils/dateRange.js",
  );
  const html = renderToStaticMarkup(createElement(Dashboard));
  const today = todayUtcMinus6();
  assert.equal(
    (html.match(new RegExp(`value="${today}"`, "g")) ?? []).length,
    2,
  );
  assert.match(html, /Datos de HOY/);
  assert.match(html, /aria-label="Actualizar panel"/);
  assert.match(html, /aria-label="Enviar consulta"/);
  assert.match(html, /aria-label="Restablecer filtros"/);
  const findings = renderToStaticMarkup(
    createElement(DashboardFindings, {
      issues: { items: [], total: 0 },
      severity: "all",
      issueNames: { error: "" },
    }),
  );
  assert.match(
    findings,
    /<details class="dashboard__card dashboard__findings">/,
  );
  assert.doesNotMatch(findings, /<details[^>]*open/);
});

test("muestra un periodo histórico aplicado sin perder la ayuda ni la actualización", async () => {
  const { DashboardFilters } = await server.ssrLoadModule(
    "/src/modules/monitoring/pages/Dashboard.jsx",
  );
  const filters = {
    startDate: "2020-12-01",
    endDate: "2020-12-20",
    explore: "all",
    severity: "all",
  };
  const html = renderToStaticMarkup(
    createElement(DashboardFilters, {
      filters,
      appliedDates: filters,
      updatedAt: new Date("2026-12-23T05:00:00.000Z"),
    }),
  );

  assert.match(html, /dashboard__filter-note--historical/);
  assert.match(html, /Datos de: 01\/12\/2020 al 20\/12\/2020/);
  assert.match(html, /Ayuda sobre filtros/);
  assert.match(html, /Actualizado al día 22\/12\/2026 23:00 CDMX/);
});

test("explica las gráficas y traduce las categorías del diagnóstico", async () => {
  const { DiagnosticSummary } = await server.ssrLoadModule(
    "/src/modules/monitoring/pages/Dashboard.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(DiagnosticSummary, {
      summary: {
        critical: 0,
        warnings: 2,
        info: 1,
        healthy: 1,
        evaluatedChecks: 4,
        categories: [
          { category: "RBAC", total: 2 },
          { category: "COVERAGE", total: 1 },
        ],
        lastEvaluation: "Hoy",
      },
    }),
  );

  assert.match(html, /Roles y permisos: 2/);
  assert.match(html, /Asignación de roles: 1/);
  assert.match(html, /Ayuda sobre Advertencias: 2 de 3 situaciones/);
  assert.match(html, /Ayuda sobre Sin problemas: 1 de 4 revisiones/);
  assert.match(html, /aria-label="Distribución por área:/);
  assert.doesNotMatch(html, />RBAC:|>COVERAGE:/);
});

test("presenta los detalles de situaciones en español y filtra por tipo", async () => {
  const { IssueList } = await server.ssrLoadModule(
    "/src/modules/monitoring/pages/Dashboard.jsx",
  );
  const items = [
    {
      id: "1",
      severity: "WARNING",
      status: "OPEN",
      category: "NAVIGATION",
      entityType: "MENU",
      entityId: "123",
      description: "Un menú necesita atención.",
      evidence: "No tiene elementos.",
      recommendation: "Revisa el menú.",
    },
    {
      id: "2",
      severity: "INFO",
      status: "OPEN",
      category: "COVERAGE",
      entityType: "USER",
      description: "Otro aviso.",
    },
  ];
  const html = renderToStaticMarkup(
    createElement(IssueList, {
      items,
      severity: "WARNING",
      names: { "MENU:123": { name: "Administración" } },
    }),
  );

  assert.match(html, />Advertencia</);
  assert.match(html, />Pendiente</);
  assert.match(html, /Navegación.*Menú/);
  assert.match(html, /Qué se encontró/);
  assert.match(html, /Qué puedes hacer/);
  assert.match(html, /Administración/);
  assert.match(html, /Menús/);
  assert.match(html, /Ayuda sobre situación detectada/);
  assert.doesNotMatch(html, /Otro aviso\.|>WARNING<|>OPEN<|Identificador|123/);
});

test("agrupa por entidad, conserva usuarios y tipos desconocidos, y señala nombres no disponibles", async () => {
  const { IssueList } = await server.ssrLoadModule(
    "/src/modules/monitoring/pages/Dashboard.jsx",
  );
  const items = [
    {
      id: "1",
      entityType: "MENU_ITEM",
      entityId: "item-id",
      description: "Elemento",
    },
    { id: "2", entityType: "ROLE", entityId: "role-id", description: "Rol" },
    {
      id: "3",
      entityType: "USER",
      entityId: "user-id",
      description: "Usuario",
    },
    {
      id: "4",
      entityType: "UNKNOWN",
      entityId: "other-id",
      description: "Otro",
    },
  ];
  const html = renderToStaticMarkup(
    createElement(IssueList, {
      items,
      severity: "all",
      names: {
        "MENU_ITEM:item-id": { name: "Inicio" },
        "ROLE:role-id": { error: true },
        "USER:user-id": { name: "Ana Pérez" },
      },
    }),
  );
  assert.ok(html.indexOf("Roles") < html.indexOf("Elementos de menú"));
  assert.match(html, /Elementos de menú/);
  assert.match(html, />Usuarios /);
  assert.match(html, /Otros elementos/);
  assert.match(html, /Inicio/);
  assert.match(html, /Ana Pérez/);
  assert.match(html, /No se pudo consultar el nombre/);
  assert.match(html, /Nombre no disponible/);
  assert.doesNotMatch(html, /item-id|role-id|user-id|other-id/);
});

test("explica los valores de tarjetas y consultas sin usar términos técnicos en inglés", async () => {
  const { MetricCard, EndpointRanking, ApplicationRanking } =
    await server.ssrLoadModule("/src/modules/monitoring/pages/Dashboard.jsx");
  const metric = renderToStaticMarkup(
    createElement(MetricCard, {
      label: "Situaciones detectadas",
      value: 3,
      hint: "4 revisiones realizadas",
      icon: () => null,
      help: "Situaciones encontradas durante la revisión.",
    }),
  );
  const endpoints = renderToStaticMarkup(
    createElement(EndpointRanking, {
      items: [
        {
          entityType: "USERS",
          entityName: "/usuarios",
          hits: 8,
          lastAccess: "Hoy",
        },
      ],
    }),
  );
  const applications = renderToStaticMarkup(
    createElement(ApplicationRanking, {
      items: [
        { applicationId: "app", name: "Aplicación", code: "APP", hits: 5 },
      ],
    }),
  );

  assert.match(metric, /Ayuda sobre Situaciones detectadas/);
  assert.match(endpoints, /8 consultas exitosas/);
  assert.match(applications, /5.*consultas/);
  assert.match(applications, /Ayuda sobre actividad de Aplicación/);
  assert.doesNotMatch(`${endpoints}${applications}`, />hits<|>USERS/);
});
