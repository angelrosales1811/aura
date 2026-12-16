import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Eye,
  Pause,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getAdministrationTableColumns } from "../../modules/administration/config/administrationTableColumns";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config";
import { createXlsxArchive } from "../utils/createXlsxArchive";
import {
  formatTableColumnValue,
  normalizeTableColumns,
  resolveTableColumnLabel,
} from "../utils/normalizeTableColumns";
import CatalogToolbar from "./CatalogToolbar";
import CellValueModal from "./CellValueModal";
import { LucideIconValue } from "./LucideIconInput";
import { useSnackbar } from "./Snackbar";

const EMPTY_DATA = Object.freeze([]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readApplicationId(record) {
  return (
    record.applicationId ??
    record.application_id ??
    record.application?.id ??
    record.application?.applicationId ??
    record.application?.application_id
  );
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Si" : "No";
  if (Array.isArray(value)) return value.length ? JSON.stringify(value) : "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2) || "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

export function truncateValue(value, maxLength = 20) {
  const formatted = formatValue(value);
  const limit = Number.isInteger(Number(maxLength))
    ? Math.min(100, Math.max(4, Number(maxLength)))
    : 20;
  const characters = Array.from(formatted);
  if (characters.length <= limit) return formatted;
  return `${characters.slice(0, limit).join("")}...`;
}

export function getFullValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString();
    }
    return value;
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function compareValues(left, right) {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }
  if (typeof left === "boolean" && typeof right === "boolean") {
    return Number(left) - Number(right);
  }

  const leftDate =
    typeof left === "string" && /^\d{4}-\d{2}-\d{2}/.test(left)
      ? Date.parse(left)
      : NaN;
  const rightDate =
    typeof right === "string" && /^\d{4}-\d{2}-\d{2}/.test(right)
      ? Date.parse(right)
      : NaN;
  if (Number.isFinite(leftDate) && Number.isFinite(rightDate)) {
    return leftDate - rightDate;
  }

  return getFullValue(left).localeCompare(getFullValue(right), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function readStoredNumber(catalogType) {
  try {
    const stored = window.localStorage.getItem(
      `catalogTable:${catalogType}:maxCharacters`,
    );
    if (stored !== null && /^\d+$/.test(stored)) {
      return Math.min(100, Math.max(4, Number(stored)));
    }
  } catch {
    // Storage can be unavailable in privacy-restricted contexts.
  }
  return 20;
}

function createColumnPreference(catalogType, defaultColumns, sourceData) {
  return {
    catalogType,
    sourceData,
    visibleColumns: [...defaultColumns],
  };
}

export default function CatalogTable({
  data = EMPTY_DATA,
  catalogType,
  loading = false,
  onView,
  onEdit,
  onStatus,
  onRefresh,
  canEdit = true,
  canStatus = true,
  statusDisabledReason,
  rowActions = [],
  onCreate,
  canCreate = false,
  createLabel,
  createAction = "create",
  onReplace,
  canReplace = false,
  replaceLabel,
  applications = [],
  applicationsLoading = false,
  applicationScopeId,
  selectedApplicationId: selectedApplicationIdProp,
  onApplicationSelectionChange,
  entityFilter,
}) {
  const showApplicationFilter = ![
    "applications",
    "permissions",
    "user-roles",
    "users",
    "sessions",
  ].includes(catalogType);
  const snackbar = useSnackbar();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [internalSelectedApplicationId, setInternalSelectedApplicationId] =
    useState("");
  const isApplicationSelectionControlled =
    selectedApplicationIdProp !== undefined;
  const selectedApplicationId = isApplicationSelectionControlled
    ? selectedApplicationIdProp
    : internalSelectedApplicationId;
  const isApplicationSelectionRequired =
    showApplicationFilter && !selectedApplicationId;
  const [sorts, setSorts] = useState([]);
  const [page, setPage] = useState(1);
  const [maxCharacters, setMaxCharacters] = useState(() =>
    readStoredNumber(catalogType),
  );
  const [characterDraft, setCharacterDraft] = useState(() =>
    String(readStoredNumber(catalogType)),
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columnSearch, setColumnSearch] = useState("");
  const [cellModal, setCellModal] = useState(null);
  const columnsMenuRef = useRef(null);
  const previousCatalogType = useRef(catalogType);
  const pageSize = 10;

  const handleApplicationSelectionChange = (nextApplicationId) => {
    if (!isApplicationSelectionControlled) {
      setInternalSelectedApplicationId(nextApplicationId);
    }
    onApplicationSelectionChange?.(nextApplicationId);
    setPage(1);
  };

  const rows = useMemo(
    () => (Array.isArray(data) ? data.filter(isRecord) : []),
    [data],
  );

  const columnConfig = useMemo(
    () => ({
      ...getAdministrationTableColumns(catalogType),
      ...(getDefaultTableColumnConfig(catalogType) ?? {}),
    }),
    [catalogType],
  );
  const columnMetadata = useMemo(
    () => normalizeTableColumns(rows, columnConfig),
    [columnConfig, rows],
  );
  const availableColumns = useMemo(
    () => columnMetadata.map((column) => column.key),
    [columnMetadata],
  );
  const defaultColumns = useMemo(
    () =>
      columnMetadata
        .filter((column) => column.defaultVisible)
        .map((column) => column.key),
    [columnMetadata],
  );
  const columnMetadataByKey = useMemo(
    () => new Map(columnMetadata.map((column) => [column.key, column])),
    [columnMetadata],
  );
  const getColumnLabel = (column) =>
    columnMetadataByKey.get(column)?.label ??
    resolveTableColumnLabel(column, getAdministrationTableColumns(catalogType));

  const [columnPreference, setColumnPreference] = useState(() =>
    createColumnPreference(catalogType, defaultColumns, data),
  );
  const activeColumnPreference =
    columnPreference.catalogType === catalogType &&
    columnPreference.sourceData === data
      ? columnPreference
      : createColumnPreference(catalogType, defaultColumns, data);
  const visibleColumns = columnMetadata
    .filter((column) =>
      activeColumnPreference.visibleColumns.includes(column.key),
    )
    .map((column) => column.key);

  useEffect(() => {
    if (previousCatalogType.current === catalogType) return;
    previousCatalogType.current = catalogType;
    setInternalSelectedApplicationId("");
    setPage(1);
  }, [catalogType]);

  useEffect(() => {
    setColumnPreference(
      createColumnPreference(catalogType, defaultColumns, data),
    );
  }, [availableColumns, catalogType, data, defaultColumns]);

  useEffect(() => {
    setMaxCharacters(readStoredNumber(catalogType));
    setCharacterDraft(String(readStoredNumber(catalogType)));
  }, [catalogType]);

  useEffect(() => {
    if (!columnsOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!columnsMenuRef.current?.contains(event.target))
        setColumnsOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setColumnsOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [columnsOpen]);

  useEffect(() => {
    if (isApplicationSelectionRequired) setColumnsOpen(false);
  }, [isApplicationSelectionRequired]);

  useEffect(() => {
    setPage(1);
  }, [entityFilter?.value]);

  const columns = visibleColumns;

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = rows.filter((row) => {
      if (showApplicationFilter) {
        if (!selectedApplicationId) return false;
        const rowApplicationId = readApplicationId(row) || applicationScopeId;
        if (
          rowApplicationId &&
          String(rowApplicationId) !== String(selectedApplicationId)
        )
          return false;
        if (!rowApplicationId && catalogType !== "permissions") return false;
      }
      if (statusFilter === "active" && row.active !== true) return false;
      if (statusFilter === "inactive" && row.active !== false) return false;
      if (!query) return true;
      return Object.values(row).some((value) =>
        getFullValue(value).toLowerCase().includes(query),
      );
    });

    if (sorts.length > 0) {
      result = [...result].sort((a, b) => {
        for (const sort of sorts) {
          const av = a[sort.column];
          const bv = b[sort.column];
          if (av == null && bv == null) continue;
          if (av == null) return 1;
          if (bv == null) return -1;
          const compared = compareValues(av, bv);
          if (compared !== 0) {
            return sort.direction === "asc" ? compared : -compared;
          }
        }
        return 0;
      });
    }
    return result;
  }, [
    rows,
    search,
    statusFilter,
    sorts,
    showApplicationFilter,
    selectedApplicationId,
    applicationScopeId,
    catalogType,
  ]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paginatedRows = filteredRows.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const changeSort = (column) => {
    setSorts((current) => {
      const currentIndex = current.findIndex((sort) => sort.column === column);
      if (currentIndex === -1) {
        return [...current, { column, direction: "asc" }];
      }

      const existing = current[currentIndex];
      if (existing.direction === "asc") {
        return current.map((sort, index) =>
          index === currentIndex ? { ...sort, direction: "desc" } : sort,
        );
      }

      return current.filter((sort) => sort.column !== column);
    });
  };

  const clearSorts = () => setSorts([]);

  const getSortForColumn = (column) =>
    sorts.find((sort) => sort.column === column);

  const getSortPriority = (column) =>
    sorts.findIndex((sort) => sort.column === column) + 1;

  const updateCharacterLimit = (value) => {
    setCharacterDraft(value);
    if (/^\d+$/.test(value)) {
      const parsed = Number(value);
      if (parsed >= 4 && parsed <= 100) {
        setMaxCharacters(parsed);
        try {
          window.localStorage.setItem(
            `catalogTable:${catalogType}:maxCharacters`,
            String(parsed),
          );
        } catch {
          // Persistencia opcional.
        }
      }
    }
  };

  const commitCharacterLimit = () => {
    const parsed = /^\d+$/.test(characterDraft) ? Number(characterDraft) : 20;
    const clamped = Math.min(100, Math.max(4, parsed));
    setMaxCharacters(clamped);
    setCharacterDraft(String(clamped));
    try {
      window.localStorage.setItem(
        `catalogTable:${catalogType}:maxCharacters`,
        String(clamped),
      );
    } catch {
      // Persistencia opcional.
    }
  };

  const toggleColumn = (column) => {
    setColumnPreference((current) => {
      const base =
        current.catalogType === catalogType && current.sourceData === data
          ? current
          : activeColumnPreference;
      let nextVisibleColumns;

      if (column === "all") {
        nextVisibleColumns = [
          ...new Set([...base.visibleColumns, ...availableColumns]),
        ];
      } else if (column === "reset") {
        nextVisibleColumns = [...defaultColumns];
      } else {
        nextVisibleColumns = base.visibleColumns.includes(column)
          ? base.visibleColumns.filter((item) => item !== column)
          : [...base.visibleColumns, column];
      }

      return {
        catalogType,
        sourceData: data,
        visibleColumns: nextVisibleColumns,
      };
    });
  };

  const exportToExcel = async () => {
    if (showApplicationFilter && !selectedApplicationId) {
      snackbar.warning(
        "Selecciona una aplicación",
        "Elige una aplicación antes de exportar los registros.",
      );
      return;
    }
    if (filteredRows.length === 0) {
      snackbar.info(
        "No hay registros para exportar",
        "No se encontraron registros con los filtros actuales.",
      );
      return;
    }

    let downloadUrl;
    try {
      const headers = columns.map(getColumnLabel);
      const rowsToExport = filteredRows.map((row) =>
        columns.map((column) => {
          if (column === "active") {
            return row.active === true ? "Activo" : row.active === false ? "Inactivo" : "—";
          }
          return formatValue(row[column]);
        }),
      );
      const archive = await createXlsxArchive(
        [headers, ...rowsToExport],
        catalogType,
      );
      const workbookBlob = new Blob([archive], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      downloadUrl = URL.createObjectURL(workbookBlob);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = `catalogo-${catalogType}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (exportError) {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      snackbar.error(
        "No se pudo exportar a Excel",
        exportError instanceof Error
          ? exportError.message
          : String(exportError),
      );
    }
  };

  return (
    <div className="catalog-table">
      <CatalogToolbar
        catalogType={catalogType}
        showApplicationFilter={showApplicationFilter}
        applications={applications}
        selectedApplicationId={selectedApplicationId}
        onApplicationChange={(event) =>
          handleApplicationSelectionChange(event.target.value)
        }
        applicationsLoading={applicationsLoading}
        entityFilter={entityFilter}
        search={search}
        onSearch={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusFilter={(event) => {
          setStatusFilter(event.target.value);
          setPage(1);
        }}
        availableColumns={availableColumns}
        visibleColumns={visibleColumns}
        defaultColumns={defaultColumns}
        onVisibleColumns={toggleColumn}
        labelFor={getColumnLabel}
        columnsOpen={columnsOpen}
        onColumnsOpen={() => setColumnsOpen((open) => !open)}
        columnSearch={columnSearch}
        onColumnSearch={setColumnSearch}
        characterDraft={characterDraft}
        onCharacterChange={updateCharacterLimit}
        onCharacterCommit={commitCharacterLimit}
        loading={loading}
        onRefresh={onRefresh}
        onExport={exportToExcel}
        onClearSort={clearSorts}
        onCreate={() => onCreate?.()}
        canCreate={canCreate}
        canCreateLabel={createLabel}
        createAction={createAction}
        onReplace={onReplace}
        canReplace={canReplace}
        replaceLabel={replaceLabel}
        menuRef={columnsMenuRef}
      />

      {(!showApplicationFilter ||
        (selectedApplicationId && (!entityFilter || entityFilter.value))) && (
        <div className="table-container generic-entity-table">
          {loading ? (
            <div className="empty-state" role="status">
              Cargando registros...
            </div>
          ) : paginatedRows.length === 0 ? (
            <div className="empty-state" role="status">
              <strong>Sin datos para mostrar</strong>
              <span>No hay registros que coincidan con los filtros.</span>
            </div>
          ) : (
            <table aria-label={`Catalogo de ${catalogType}`}>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      aria-sort={
                        getSortForColumn(column)
                          ? getSortForColumn(column).direction === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        className={`catalog-sort ${getSortForColumn(column) ? "is-sorted" : ""}`}
                        type="button"
                        onClick={() => changeSort(column)}
                        title={
                          getSortForColumn(column)
                            ? `Prioridad ${getSortPriority(column)}: ${
                                getSortForColumn(column).direction === "asc"
                                  ? "ascendente; pulsa para descendente"
                                  : "descendente; pulsa para desactivar"
                              }`
                            : "Sin orden; pulsa para ordenar ascendente"
                        }
                      >
                        {getColumnLabel(column)}
                        {getSortForColumn(column) ? (
                          <span
                            className="catalog-sort__indicator"
                            aria-hidden="true"
                          >
                            {getSortForColumn(column).direction === "asc" ? (
                              <ArrowUp size={14} />
                            ) : (
                              <ArrowDown size={14} />
                            )}
                            <span>{getSortPriority(column)}</span>
                          </span>
                        ) : (
                          <ArrowDownUp
                            className="catalog-sort__inactive"
                            size={14}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </th>
                  ))}
                  <th scope="col" className="catalog-actions-column">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((row, index) => (
                  <tr key={row.id ?? index}>
                    {columns.map((column) => (
                      <td key={column}>
                        {column === "active" ? (
                          <span
                            className={`catalog-status ${row.active === true ? "catalog-status--active" : row.active === false ? "catalog-status--inactive" : ""}`}
                          >
                            {row.active === true ? "Activo" : row.active === false ? "Inactivo" : "—"}
                          </span>
                        ) : column === "icon" ? (
                          <LucideIconValue value={row.icon} iconOnly />
                        ) : (
                          (() => {
                            const formatted = formatTableColumnValue(
                              row[column],
                              columnMetadataByKey.get(column),
                            );
                            const truncated = truncateValue(
                              formatted,
                              maxCharacters,
                            );
                            const needsModal =
                              truncated !== formatted && formatted !== "—";
                            return (
                              <button
                                type="button"
                                className={`catalog-cell-value ${needsModal ? "catalog-cell-value--truncated" : ""} ${column === "id" ? "catalog-uuid" : ""}`}
                                disabled={!needsModal}
                                onClick={() =>
                                  needsModal &&
                                  setCellModal({
                                    catalogType,
                                    column,
                                    value: row[column],
                                  })
                                }
                                title={
                                  needsModal ? "Ver valor completo" : undefined
                                }
                              >
                                {truncated}
                              </button>
                            );
                          })()
                        )}
                      </td>
                    ))}
                    <td className="catalog-actions">
                      <button
                        type="button"
                        className="catalog-action--view"
                        title="Consultar"
                        onClick={() => onView(row)}
                        aria-label="Consultar registro"
                      >
                        <Eye size={17} aria-hidden="true" />
                      </button>
                      {rowActions.filter((action) => !action.isVisible || action.isVisible(row)).map((action) => (
                        <button
                          key={action.label}
                          type="button"
                          className={action.className}
                          title={action.disabledReason?.(row) || action.label}
                          aria-label={action.label}
                          disabled={action.disabled || Boolean(action.disabledReason?.(row))}
                          onClick={() => action.onClick(row)}
                        >
                          <action.icon size={17} aria-hidden="true" />
                        </button>
                      ))}
                      {canEdit && (
                        <button
                          type="button"
                          className="catalog-action--edit"
                          title="Editar"
                          onClick={() => onEdit(row)}
                          aria-label="Editar registro"
                        >
                          <Pencil size={17} aria-hidden="true" />
                        </button>
                      )}
                      {canStatus && (
                        <button
                          type="button"
                          className={
                            row.active
                              ? "catalog-action--delete"
                              : "catalog-action--restore"
                          }
                          title={
                            statusDisabledReason?.(row) ||
                            (row.active ? "Desactivar" : "Reactivar")
                          }
                          disabled={Boolean(statusDisabledReason?.(row))}
                          onClick={() => onStatus(row)}
                          aria-label={
                            row.active
                              ? "Desactivar registro"
                              : "Reactivar registro"
                          }
                        >
                          {row.active ? (
                            <Pause size={17} aria-hidden="true" />
                          ) : (
                            <RotateCcw size={17} aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {(!showApplicationFilter ||
        (selectedApplicationId && (!entityFilter || entityFilter.value))) && (
        <div className="catalog-pagination">
          <span>{filteredRows.length} registro(s)</span>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
          >
            Anterior
          </button>
          <span>
            Pagina {safePage} de {pageCount}
          </span>
          <button
            type="button"
            disabled={safePage >= pageCount}
            onClick={() => setPage(safePage + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
      {cellModal && (
        <CellValueModal
          isOpen
          catalogType={cellModal.catalogType}
          column={getColumnLabel(cellModal.column)}
          value={cellModal.value}
          displayValue={formatTableColumnValue(
            cellModal.value,
            columnMetadataByKey.get(cellModal.column),
          )}
          onClose={() => setCellModal(null)}
        />
      )}
    </div>
  );
}
