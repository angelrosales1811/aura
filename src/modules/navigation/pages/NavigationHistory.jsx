import { useEffect, useId, useMemo, useState } from "react";
import PageTabs from "../../../shared/components/PageTabs";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import { AuditContractError } from "../../../shared/utils/auditModel";
import {
  nextCatalogSort,
  sortCatalogRows,
} from "../../../shared/utils/catalogSorting";
import { PaginationCollectionError } from "../../../shared/utils/collectPaginatedRecords";
import { createXlsxArchive } from "../../../shared/utils/createXlsxArchive";
import { downloadFile } from "../../../shared/utils/downloadFile";
import { uniqueStringValues } from "../../../shared/utils/uniqueStringValues";
import {
  applicationsService,
  menuItemsService,
  usersService,
} from "../../administration/services/catalogServices";
import {
  AuditFilters,
  AuditPagination,
} from "../components/NavigationHistoryControls";
import {
  AuditComparison,
  AuditDetails,
  AuditSimulationActivity,
  AuditTable,
  AuditTimeline,
} from "../components/NavigationHistoryViews";
import useNavigationHistory from "../hooks/useNavigationHistory";
import {
  filterHistoryEvents,
  DEFAULT_HISTORY_COLUMNS,
  HISTORY_COLUMN_KEYS,
  navigationHistorySortValue,
} from "../utils/navigationHistoryColumns";
import { navigationHistoryExportRows } from "../utils/navigationHistoryExport";
import { describeNavigationAction } from "../utils/navigationHistoryModel";
import "./NavigationHistory.css";

const TABS = [
  { id: "history", label: "Historial General" },
  { id: "timeline", label: "Línea de Tiempo" },
  { id: "comparison", label: "Comparador de Cambios" },
  { id: "simulations", label: "Actividad de Simulación" },
];

const CHARACTER_LIMIT_KEY = "catalogTable:historial-navegacion:maxCharacters";

function readCharacterLimit() {
  try {
    const stored = window.localStorage.getItem(CHARACTER_LIMIT_KEY);
    if (stored !== null && /^\d+$/.test(stored))
      return Math.min(100, Math.max(4, Number(stored)));
  } catch {
    // La preferencia es opcional cuando el almacenamiento no está disponible.
  }
  return 20;
}

function errorMessage(error) {
  if (error instanceof AuditContractError)
    return "El servidor devolvió un formato de historial incompatible.";
  if (error instanceof PaginationCollectionError) return error.message;
  return (
    {
      401: "La sesión no es válida o expiró.",
      403: "No tienes autorización para consultar este historial.",
      404: "No se encontró el historial de navegación.",
      500: "El servidor no pudo consultar el historial. Inténtalo más tarde.",
    }[error?.status] ??
    "No se pudo consultar el historial. Verifica tu conexión e inténtalo nuevamente."
  );
}

export default function NavigationHistory() {
  const idPrefix = useId();
  const snackbar = useSnackbar();
  const [applicationId, setApplicationId] = useState("");
  const { state, refresh } = useNavigationHistory(applicationId);
  const [tab, setTab] = useState("history");
  const [timelineAscending, setTimelineAscending] = useState(false);
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState("all");
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_HISTORY_COLUMNS);
  const [sorts, setSorts] = useState([]);
  const [maxCharacters, setMaxCharacters] = useState(readCharacterLimit);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selectedId, setSelectedId] = useState(null);
  const [applicationRevision, setApplicationRevision] = useState(0);
  const [applications, setApplications] = useState({
    items: [],
    loading: true,
    error: false,
  });
  const [catalogs, setCatalogs] = useState({
    users: [],
    items: [],
    failed: false,
  });

  useEffect(() => {
    let active = true;
    setApplications((current) => ({ ...current, loading: true, error: false }));
    applicationsService
      .getAll()
      .then((items) => {
        if (!active) return;
        setApplications({ items, loading: false, error: false });
      })
      .catch(() => {
        if (active) setApplications({ items: [], loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [applicationRevision]);

  useEffect(() => {
    if (!applicationId) return undefined;
    let active = true;
    Promise.allSettled([usersService.getAll(), menuItemsService.getAll()]).then(
      (results) => {
        if (!active) return;
        setCatalogs({
          users: results[0].status === "fulfilled" ? results[0].value : [],
          items: results[1].status === "fulfilled" ? results[1].value : [],
          failed: results.some((result) => result.status === "rejected"),
        });
      },
    );
    return () => {
      active = false;
    };
  }, [applicationId]);

  const events = state.data ?? [];
  const actions = useMemo(
    () => uniqueStringValues(events, (event) => event.action),
    [events],
  );
  const filtered = useMemo(
    () =>
      filterHistoryEvents(
        events,
        { action, search, result },
        applications.items,
        catalogs.users,
      ),
    [events, action, search, result, applications.items, catalogs.users],
  );
  const sorted = useMemo(
    () =>
      sortCatalogRows(filtered, sorts, (event, column) =>
        navigationHistorySortValue(
          event,
          column,
          applications.items,
          catalogs.users,
        ),
      ),
    [filtered, sorts, applications.items, catalogs.users],
  );
  const pageItems = useMemo(
    () => sorted.slice((page - 1) * limit, page * limit),
    [sorted, page, limit],
  );
  const pageData = { page, limit, total: filtered.length, items: pageItems };
  const selected = pageItems.find((event) => event.id === selectedId) ?? null;
  const itemNames = useMemo(
    () =>
      Object.fromEntries(
        catalogs.items.map((item) => [
          item.id,
          item.name ?? item.external_name ?? item.id,
        ]),
      ),
    [catalogs.items],
  );
  const changeApplication = (value) => {
    setApplicationId(value);
    setAction("");
    setSearch("");
    setResult("all");
    setSorts([]);
    setPage(1);
    setSelectedId(null);
    setTab("history");
  };
  const refreshHistory = () => {
    setAction("");
    setSearch("");
    setResult("all");
    setSorts([]);
    setPage(1);
    setSelectedId(null);
    refresh();
  };
  const changeMaxCharacters = (value) => {
    setMaxCharacters(value);
    try {
      window.localStorage.setItem(CHARACTER_LIMIT_KEY, String(value));
    } catch {
      // La preferencia es opcional cuando el almacenamiento no está disponible.
    }
  };
  const changeVisibleColumns = (column) => {
    setVisibleColumns((current) => {
      if (column === "all") return [...HISTORY_COLUMN_KEYS];
      if (column === "reset") return [...DEFAULT_HISTORY_COLUMNS];
      return current.includes(column)
        ? current.filter((key) => key !== column)
        : [...current, column];
    });
  };
  const copy = async (label, value) => {
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Portapapeles no disponible.");
      await navigator.clipboard.writeText(String(value));
      snackbar.success("Copiado", `${label} se copió al portapapeles.`);
    } catch {
      snackbar.error(
        "No se pudo copiar",
        "Comprueba los permisos del portapapeles.",
      );
    }
  };
  const exportData = async () => {
    if (filtered.length === 0) {
      snackbar.info("Sin datos", "No hay registros para exportar.");
      return;
    }
    if (visibleColumns.length === 0) {
      snackbar.info(
        "Sin columnas",
        "Selecciona al menos una columna para exportar.",
      );
      return;
    }
    try {
      const rows = navigationHistoryExportRows(
        sorted,
        applications.items,
        catalogs.users,
        visibleColumns,
      );
      const file = await createXlsxArchive(rows, "Historial");
      downloadFile(
        "historial-navegacion.xlsx",
        file,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      snackbar.success(
        "Exportación lista",
        "Se exportaron los registros cargados y filtrados.",
      );
    } catch {
      snackbar.error("No se pudo exportar a Excel", "Inténtalo nuevamente.");
    }
  };

  return (
    <PageContainer
      title="Historial de Navegación"
      description="Auditoría y diagnóstico de cambios, relaciones y simulaciones de navegación."
      tabs={
        applicationId &&
        state.data && (
          <PageTabs
            tabs={TABS}
            activeTab={tab}
            onChange={setTab}
            idPrefix={idPrefix}
          />
        )
      }
    >
      <div className="audit-history">
        <AuditFilters
          applicationId={applicationId}
          onApplicationChange={changeApplication}
          applications={applications.items}
          applicationsLoading={applications.loading}
          action={action}
          actions={actions}
          onAction={(value) => {
            setAction(value);
            setPage(1);
            setSelectedId(null);
          }}
          loading={state.loading}
          hasData={Boolean(state.data)}
          onRefresh={refreshHistory}
          onExport={exportData}
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
            setSelectedId(null);
          }}
          result={result}
          onResult={(value) => {
            setResult(value);
            setPage(1);
            setSelectedId(null);
          }}
          visibleColumns={visibleColumns}
          onVisibleColumns={changeVisibleColumns}
          maxCharacters={maxCharacters}
          onMaxCharacters={changeMaxCharacters}
          onClearSort={() => setSorts([])}
        />
        {applications.error && (
          <div className="audit-history__error" role="alert">
            No se pudieron cargar las aplicaciones.{" "}
            <button
              type="button"
              onClick={() => setApplicationRevision((value) => value + 1)}
            >
              Reintentar
            </button>
          </div>
        )}
        {applicationId && catalogs.failed && (
          <p className="audit-history__warning" role="status">
            No se pudieron cargar todos los catálogos; se mostrarán
            identificadores cuando no haya nombres disponibles.
          </p>
        )}
        {state.loading && (
          <p role="status">
            Cargando historial de navegación
            {state.progress &&
              ` (${state.progress.loaded} de ${state.progress.total})`}
            ...
          </p>
        )}
        {state.error && (
          <div className="audit-history__error" role="alert">
            {errorMessage(state.error)}{" "}
            <button type="button" onClick={refreshHistory}>
              Reintentar
            </button>
          </div>
        )}
        {/* {state.incomplete && (
          <p className="audit-history__warning" role="status">
            El historial cambió o algunas páginas están incompletas durante la
            consulta. La tabla, las acciones y el Excel pueden omitir registros;
            actualiza para volver a intentar.
          </p>
        )} */}
        {state.unassignedCount > 0 && (
          <p className="audit-history__warning" role="status">
            Se omitieron {state.unassignedCount} eventos sin una aplicación
            identificable.
          </p>
        )}
        {state.data && (
          <>
            <div
              id={`${idPrefix}-panel`}
              role="tabpanel"
              aria-labelledby={`${idPrefix}-tab-${tab}`}
            >
              {events.length === 0 ? (
                <p role="status">No hay eventos para esta consulta.</p>
              ) : filtered.length === 0 ? (
                <p role="status">
                  No hay coincidencias para los filtros seleccionados.
                </p>
              ) : null}
              <div className="audit-history__layout">
                <div className="audit-history__main">
                  {tab === "history" && (
                    <AuditTable
                      events={pageItems}
                      onSelect={(event) => setSelectedId(event.id)}
                      applications={applications.items}
                      users={catalogs.users}
                      visibleColumns={visibleColumns}
                      maxCharacters={maxCharacters}
                      sorts={sorts}
                      onSort={(column) => {
                        setSorts((current) => nextCatalogSort(current, column));
                        setPage(1);
                        setSelectedId(null);
                      }}
                    />
                  )}
                  {tab === "timeline" && (
                    <AuditTimeline
                      events={pageItems}
                      onSelect={(event) => setSelectedId(event.id)}
                      onCopy={copy}
                      ascending={timelineAscending}
                      onOrderChange={setTimelineAscending}
                    />
                  )}
                  {tab === "comparison" && (
                    <>
                      <label className="audit-history__field">
                        Evento de la página cargada
                        <select
                          value={selected?.id ?? ""}
                          onChange={(event) =>
                            setSelectedId(event.target.value || null)
                          }
                        >
                          <option value="">Selecciona un evento</option>
                          {pageItems.map((event) => (
                            <option key={event.id} value={event.id}>
                              #{event.id} ·{" "}
                              {describeNavigationAction(event.action).label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <AuditComparison
                        event={selected}
                        onCopy={copy}
                        itemNames={itemNames}
                      />
                    </>
                  )}
                  {tab === "simulations" && (
                    <AuditSimulationActivity
                      events={pageItems}
                      onSelect={(event) => setSelectedId(event.id)}
                      onCopy={copy}
                    />
                  )}
                </div>
                <AuditDetails
                  event={selected}
                  onClose={() => setSelectedId(null)}
                  onCompare={() => setTab("comparison")}
                  onCopy={copy}
                />
              </div>
              <AuditPagination
                data={pageData}
                onPage={(value) => {
                  setPage(value);
                  setSelectedId(null);
                }}
                onLimit={(value) => {
                  setLimit(value);
                  setPage(1);
                  setSelectedId(null);
                }}
              />
            </div>
          </>
        )}
      </div>
    </PageContainer>
  );
}
