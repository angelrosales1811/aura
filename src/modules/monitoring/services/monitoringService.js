import { apiRequest } from "../../../services/http/apiClient";
import {
  applicationsService,
  menuItemsService,
  menusService,
  modulesService,
  permissionsService,
  resourcesService,
  rolesService,
  usersService,
} from "../../administration/services/catalogServices";

const APPLICATION_ID = "30aa6643-de90-4dee-845c-687a31dc781f";
const ISSUE_ENTITY_SERVICES = {
  APPLICATION: applicationsService,
  ROLE: rolesService,
  MODULE: modulesService,
  RESOURCE: resourcesService,
  PERMISSION: permissionsService,
  MENU: menusService,
  MENU_ITEM: menuItemsService,
  USER: usersService,
};

export function issueEntityKey(issue) {
  if (typeof issue?.entityId !== "string" || !issue.entityId.trim()) return "";
  if (!Object.hasOwn(ISSUE_ENTITY_SERVICES, issue.entityType)) return "";
  return `${issue.entityType}:${issue.entityId}`;
}

export async function loadIssueEntityNames(issues, signal) {
  const entities = new Map();
  for (const issue of issues) {
    const key = issueEntityKey(issue);
    if (key && !entities.has(key)) entities.set(key, issue);
  }

  const entries = [...entities.entries()];
  const results = await Promise.allSettled(
    entries.map(([, issue]) =>
      ISSUE_ENTITY_SERVICES[issue.entityType].getById(issue.entityId, {
        signal,
        showGlobalLoading: false,
      }),
    ),
  );
  return Object.fromEntries(
    results.map((result, index) => {
      const [key, issue] = entries[index];
      if (result.status === "rejected") return [key, { error: true }];
      const entity = result.value;
      const value =
        issue.entityType === "USER"
          ? (entity?.full_name ?? entity?.fullName)
          : (entity?.external_name ??
            entity?.externalName ??
            (issue.entityType === "APPLICATION" ? entity?.name : undefined));
      const name = typeof value === "string" ? value.trim() : "";
      return [key, { name }];
    }),
  );
}

function queryPath(path, params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}

function requestMonitoringResource(path, params, signal) {
  return apiRequest(queryPath(path, params), {
    signal,
    showGlobalLoading: false,
  });
}

function assertItems(response, endpoint) {
  if (!Array.isArray(response?.items)) {
    throw new Error(
      `La respuesta de ${endpoint} no contiene una lista válida.`,
    );
  }
  return response;
}

function assertDiagnosticSummary(response) {
  const countFields = [
    "critical",
    "warnings",
    "info",
    "healthy",
    "evaluatedChecks",
    "totalIssues",
  ];
  if (
    !response ||
    typeof response !== "object" ||
    countFields.some((field) => !Number.isFinite(response[field])) ||
    !Array.isArray(response.categories) ||
    response.categories.some(
      (category) =>
        typeof category?.category !== "string" ||
        !Number.isFinite(category.total),
    ) ||
    !Array.isArray(response.topIssues)
  ) {
    throw new Error(
      "La respuesta del resumen de diagnóstico tiene un formato incompatible.",
    );
  }
  return response;
}

function assertIssues(response) {
  if (!Number.isFinite(response?.total)) {
    throw new Error(
      "La respuesta de /monitoring/diagnostics/issues no contiene un total válido.",
    );
  }
  return assertItems(response, "/monitoring/diagnostics/issues");
}

export async function loadMonitoringDashboard(
  { startDate = "", endDate = "" } = {},
  signal,
) {
  const activityFilters = { startDate, endDate };
  const [users, catalogs, applications, summary, issues] = await Promise.all([
    requestMonitoringResource(
      "/monitoring/users/top",
      { ...activityFilters, page: 1, limit: 3 },
      signal,
    ),
    requestMonitoringResource(
      "/monitoring/catalogs/top-used",
      { ...activityFilters, limit: 10 },
      signal,
    ),
    requestMonitoringResource(
      "/monitoring/applications/top-used",
      { ...activityFilters, limit: 10 },
      signal,
    ),
    requestMonitoringResource(
      "/monitoring/diagnostics/summary",
      { aplication: APPLICATION_ID },
      signal,
    ),
    requestMonitoringResource(
      "/monitoring/diagnostics/issues",
      { aplication: APPLICATION_ID, page: 1, limit: 25 },
      signal,
    ),
  ]);

  if (!Number.isFinite(users?.total)) {
    throw new Error(
      "La respuesta del ranking de usuarios no contiene un total válido.",
    );
  }

  return {
    users: assertItems(users, "/monitoring/users/top"),
    catalogs: assertItems(catalogs, "/monitoring/catalogs/top-used"),
    applications: assertItems(
      applications,
      "/monitoring/applications/top-used",
    ),
    summary: assertDiagnosticSummary(summary),
    issues: assertIssues(issues),
  };
}
