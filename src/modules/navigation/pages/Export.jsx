import { ChevronRight, Code, Upload } from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { LucideIconValue } from "../../../shared/components/LucideIconInput";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import { createCsvArchive } from "../../../shared/utils/createCsvArchive";
import {
  toUtcDayRange,
  validateDateRange,
} from "../../../shared/utils/dateRange";
import { downloadFile } from "../../../shared/utils/downloadFile";
import { usersService } from "../../administration/services/catalogServices";
import NavigationQueryFilters from "../components/NavigationQueryFilters";
import { getNavigationExport } from "../services/navigationExportService";
import "./Export.css";

const COLLECTIONS = [
  { key: "menus", label: "Menús", description: "Catálogo y configuración" },
  {
    key: "menuItems",
    label: "Elementos de menú",
    description: "Rutas, iconos y módulos",
  },
  {
    key: "menuItemAssociations",
    label: "Asociaciones",
    description: "Relaciones menú-elemento",
  },
  {
    key: "roleMenus",
    label: "Menús por rol",
    description: "Asignaciones de navegación",
  },
];

function getRecordDisplay(record, collectionKey, menusById, itemsById) {
  const related =
    collectionKey === "menuItemAssociations"
      ? itemsById.get(record.menuItemId)
      : collectionKey === "roleMenus"
        ? menusById.get(record.menu_id)
        : null;
  const name =
    [
      record.external_name,
      related?.external_name,
      record.description,
      record.menu_id,
      record.menuItemId,
      record.id,
    ].find((value) => typeof value === "string" && value.trim()) ?? "—";
  const icon = [record.icon, related?.icon].find(
    (value) => typeof value === "string" && value.trim(),
  );
  return { name, icon };
}

export function getExportSummaries(data, collection, search, status) {
  const query = search.trim().toLocaleLowerCase();
  const menusById = new Map(data.menus.map((row) => [row.id, row]));
  const itemsById = new Map(data.menuItems.map((row) => [row.id, row]));

  return COLLECTIONS.filter(
    ({ key }) => collection === "all" || key === collection,
  ).map((item) => ({
    ...item,
    records: data[item.key].filter(
      (row) =>
        (status === "all" || String(row.active) === status) &&
        (!query ||
          item.label.toLocaleLowerCase().includes(query) ||
          getRecordDisplay(row, item.key, menusById, itemsById)
            .name.toLocaleLowerCase()
            .includes(query) ||
          Object.values(row).some((value) =>
            String(value ?? "")
              .toLocaleLowerCase()
              .includes(query),
          )),
    ),
  }));
}

export function ExportRecordTable({
  records,
  collectionKey,
  collectionLabel,
  menus,
  menuItems,
}) {
  const menusById = useMemo(
    () => new Map(menus.map((row) => [row.id, row])),
    [menus],
  );
  const itemsById = useMemo(
    () => new Map(menuItems.map((row) => [row.id, row])),
    [menuItems],
  );

  if (!records.length)
    return (
      <p role="status">No hay registros para los filtros seleccionados.</p>
    );

  return (
    <div className="navigation-export__records">
      <table aria-label={`Registros de ${collectionLabel}`}>
        <thead>
          <tr>
            <th scope="col">Icono</th>
            <th scope="col">Nombre</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record, index) => {
            const { name, icon } = getRecordDisplay(
              record,
              collectionKey,
              menusById,
              itemsById,
            );
            const active = record.active;
            return (
              <tr key={record.id ?? index}>
                <td>
                  {icon ? <LucideIconValue value={icon} iconOnly /> : "—"}
                </td>
                <td>{name}</td>
                <td>
                  {typeof active === "boolean" ? (
                    <span
                      className={`catalog-status catalog-status--${active ? "active" : "inactive"}`}
                    >
                      {active ? "Activo" : "Inactivo"}
                    </span>
                  ) : (
                    "No disponible"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ExportCollectionTable({ summaries, data }) {
  const idPrefix = useId();
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (key) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="table-container generic-entity-table">
      <table aria-label="Contenido de la exportación">
        <thead>
          <tr>
            <th scope="col">Entidad</th>
            <th scope="col">Descripción</th>
            <th scope="col">Registros</th>
            <th scope="col">Estado</th>
            <th scope="col">Incluido en JSON y CSV</th>
          </tr>
        </thead>
        <tbody>
          {summaries.map((item) => {
            const isExpanded = expanded.has(item.key);
            const panelId = `${idPrefix}-${item.key}`;
            return (
              <Fragment key={item.key}>
                <tr>
                  <td>
                    <button
                      type="button"
                      className="navigation-export__toggle"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      aria-label={`${isExpanded ? "Ocultar" : "Mostrar"} registros de ${item.label}`}
                      onClick={() => toggle(item.key)}
                    >
                      <ChevronRight
                        className={isExpanded ? "is-expanded" : ""}
                        size={16}
                        aria-hidden="true"
                      />
                      {item.label}
                    </button>
                  </td>
                  <td>{item.description}</td>
                  <td>{item.records.length}</td>
                  <td>
                    {item.records.length ? "Disponible" : "Sin registros"}
                  </td>
                  <td>Sí</td>
                </tr>
                <tr
                  id={panelId}
                  hidden={!isExpanded}
                  className="navigation-export__detail-row"
                >
                  <td colSpan={5}>
                    {isExpanded && (
                      <ExportRecordTable
                        records={item.records}
                        collectionKey={item.key}
                        collectionLabel={item.label}
                        menus={data.menus}
                        menuItems={data.menuItems}
                      />
                    )}
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Export() {
  const snackbar = useSnackbar();
  const [userId, setUserId] = useState("");
  const [dates, setDates] = useState({ startDate: "", endDate: "" });
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [usersRevision, setUsersRevision] = useState(0);
  const [data, setData] = useState(null);
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [collection, setCollection] = useState("all");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const request = useRef(null);
  const dateError = validateDateRange(dates);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setUsersLoading(true);
    setUsersError("");
    usersService
      .getAll(
        {},
        { signal: controller.signal, strict: true, showGlobalLoading: false },
      )
      .then((records) => {
        if (records.some((user) => !user?.id))
          throw new Error("La lista contiene usuarios sin identificador.");
        if (active) setUsers(records);
      })
      .catch((requestError) => {
        if (active)
          setUsersError(
            `No se pudieron cargar los usuarios: ${requestError.message}`,
          );
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [usersRevision]);

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );

  const clearResults = () => {
    request.current?.abort();
    request.current = null;
    setData(null);
    setAppliedFilters(null);
    setLoading(false);
    setError("");
    setCollection("all");
    setSearch("");
    setStatus("all");
  };

  const load = async (filters) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setData(null);
    setAppliedFilters(null);
    setError("");
    try {
      const response = await getNavigationExport(filters, {
        signal: controller.signal,
      });
      if (request.current !== controller) return;
      setData(response);
      setAppliedFilters(filters);
    } catch (requestError) {
      if (
        request.current === controller &&
        requestError.name !== "AbortError"
      ) {
        setError(
          `No se pudo consultar la exportación: ${requestError.message}`,
        );
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  };

  const submit = () => {
    if (!userId || dateError) return;
    setCollection("all");
    setSearch("");
    setStatus("all");
    load({
      ...toUtcDayRange(dates),
      ...(userId !== "__all__" ? { user_id: userId } : {}),
    });
  };

  const summaries = useMemo(
    () => (data ? getExportSummaries(data, collection, search, status) : []),
    [data, collection, search, status],
  );
  const hasResults =
    data && COLLECTIONS.some(({ key }) => data[key].length > 0);

  const exportJson = () => {
    try {
      downloadFile(
        "navegacion.json",
        JSON.stringify(data, null, 2),
        "application/json;charset=utf-8",
      );
    } catch (requestError) {
      setError(`No se pudo exportar JSON: ${requestError.message}`);
    }
  };

  const exportCsv = async (apiFormat) => {
    if (!appliedFilters) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      let collections;
      if (apiFormat) {
        const response = await getNavigationExport(appliedFilters, {
          format: "csv",
          signal: controller.signal,
        });
        collections = {
          asignaciones: response.data,
          asociaciones: response.menuItemAssociations,
        };
      } else {
        collections = Object.fromEntries(
          COLLECTIONS.map(({ key }) => [key, data[key]]),
        );
      }
      const archive = await createCsvArchive(collections);
      if (request.current !== controller) return;
      downloadFile("navegacion-csv.zip", archive, "application/zip");
      snackbar.success(
        "Exportación lista",
        apiFormat
          ? "El ZIP contiene las dos colecciones devueltas por la API CSV."
          : "El ZIP contiene las cuatro colecciones consultadas.",
      );
    } catch (requestError) {
      if (
        request.current === controller &&
        requestError.name !== "AbortError"
      ) {
        setError(`No se pudo exportar CSV: ${requestError.message}`);
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  };

  return (
    <PageContainer title="Exportar Datos">
      <div className="navigation-export">
        <div className="catalog-controls-panel">
          <NavigationQueryFilters
            userId={userId}
            users={users}
            dates={dates}
            dateError={dateError}
            onDatesChange={(value) => {
              clearResults();
              setDates(value);
            }}
            onPreset={(value) => {
              clearResults();
              setDates(value);
            }}
            onUserChange={(value) => {
              clearResults();
              setUserId(value);
            }}
            onClear={() => {
              clearResults();
              setUserId("");
              setDates({ startDate: "", endDate: "" });
            }}
            onSubmit={submit}
            loading={loading}
          />
          {usersLoading && <div role="status">Cargando usuarios...</div>}
          {hasResults && !loading && (
            <section
              className="catalog-toolbar navigation-export__controls"
              aria-label="Controles de resultados"
            >
              <label className="catalog-toolbar__control navigation-export__search">
                <span>Buscar</span>
                <input
                  className="catalog-toolbar__field"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar registros..."
                />
              </label>
              <label className="catalog-toolbar__control">
                <span>Entidad</span>
                <select
                  className="catalog-toolbar__field"
                  value={collection}
                  onChange={(event) => setCollection(event.target.value)}
                >
                  <option value="all">Todas</option>
                  {COLLECTIONS.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="catalog-toolbar__control">
                <span>Estado</span>
                <select
                  className="catalog-toolbar__field"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="all">Todos</option>
                  <option value="true">Activos</option>
                  <option value="false">Inactivos</option>
                </select>
              </label>
              <div className="catalog-toolbar__actions">
                {/* <button
                  type="button"
                  className="catalog-refresh tooltip catalog-icon-action"
                  data-tooltip="Actualizar"
                  aria-label="Actualizar resultados"
                  onClick={() => load(appliedFilters)}
                >
                </button> */}
                <button
                  type="button"
                  className="catalog-export-button tooltip catalog-icon-action"
                  onClick={exportJson}
                  data-tooltip="Exportar JSON"
                  aria-label="Exportar JSON"
                >
                  <Code size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="catalog-export-button tooltip catalog-icon-action"
                  onClick={() => exportCsv(false)}
                  data-tooltip="Exportar CSV"
                  aria-label="Exportar CSV"
                >
                  <Upload size={16} aria-hidden="true" />
                </button>
                {/* <button
                  type="button"
                  className="catalog-export-button navigation-export__download"
                  onClick={() => exportCsv(true)}
                >
                  CSV API
                </button> */}
              </div>
            </section>
          )}
        </div>
        {usersError && (
          <div className="catalog-error" role="alert">
            {usersError}{" "}
            <button
              type="button"
              onClick={() => setUsersRevision((value) => value + 1)}
            >
              Reintentar
            </button>
          </div>
        )}
        {loading && <p role="status">Procesando exportación...</p>}
        {error && (
          <div className="catalog-error" role="alert">
            {error}
          </div>
        )}
        {data && !hasResults && !loading && (
          <p role="status">No hay registros para esta consulta.</p>
        )}
        {hasResults && !loading && (
          <section
            className="navigation-export__card"
            aria-label="Contenido de la exportación"
          >
            <h2>Contenido de la exportación</h2>
            <p>
              Los filtros de entidad, búsqueda y estado solo afectan esta vista.
              JSON y CSV incluyen las cuatro colecciones; CSV API contiene las
              dos colecciones devueltas por la API en ese formato.
            </p>
            <ExportCollectionTable summaries={summaries} data={data} />
          </section>
        )}
      </div>
    </PageContainer>
  );
}
