import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { CATALOG_SCHEMAS } from "../../modules/administration/config/catalogSchemas";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas";
import CellValueModal from "./CellValueModal";
import CatalogToolbar from "./CatalogToolbar";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function labelFor(catalogType, column) {
  const field = CATALOG_SCHEMAS[catalogType]?.fields?.[column] ??
    RELATION_SCHEMAS[catalogType]?.fields?.[column];
  if (field?.label) return field.label;
  return column
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

export function truncateValue(value, maxLength = 12) {
  const formatted = formatValue(value);
  const limit = Number.isInteger(Number(maxLength))
    ? Math.min(100, Math.max(4, Number(maxLength)))
    : 12;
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

  const leftDate = typeof left === "string" && /^\d{4}-\d{2}-\d{2}/.test(left)
    ? Date.parse(left)
    : NaN;
  const rightDate = typeof right === "string" && /^\d{4}-\d{2}-\d{2}/.test(right)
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
    const stored = window.localStorage.getItem(`catalogTable:${catalogType}:maxCharacters`);
    if (stored !== null && /^\d+$/.test(stored)) {
      return Math.min(100, Math.max(4, Number(stored)));
    }
  } catch {
    // Storage can be unavailable in privacy-restricted contexts.
  }
  return 12;
}

function readStoredColumns(catalogType) {
  try {
    const stored = window.localStorage.getItem(`catalogTable:${catalogType}:visibleColumns`);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export default function CatalogTable({
  data = [],
  catalogType,
  loading = false,
  onView,
  onEdit,
  onStatus,
  onRefresh,
  canEdit = true,
  canStatus = true,
  onCreate,
  canCreate = false,
  createLabel,
  onReplace,
  canReplace = false,
  replaceLabel,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sorts, setSorts] = useState([]);
  const [page, setPage] = useState(1);
  const [maxCharacters, setMaxCharacters] = useState(() => readStoredNumber(catalogType));
  const [characterDraft, setCharacterDraft] = useState(() => String(readStoredNumber(catalogType)));
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columnSearch, setColumnSearch] = useState("");
  const [cellModal, setCellModal] = useState(null);
  const columnsMenuRef = useRef(null);
  const pageSize = 10;

  const rows = useMemo(
    () => (Array.isArray(data) ? data.filter(isRecord) : []),
    [data],
  );

  const availableColumns = useMemo(() => {
    const configured = CATALOG_SCHEMAS[catalogType]?.createFields ?? [];
    const fromRows = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    return [...new Set(["id", ...configured, ...fromRows])].filter((column) =>
      column !== "password" && column !== "passwordHash",
    );
  }, [catalogType, rows]);

  const defaultColumns = useMemo(() => {
    const mapped = {
      applications: ["code", "name", "description", "active"],
      roles: ["internal_name", "external_name", "description", "active"],
      modules: ["internal_name", "external_name", "description", "active"],
      resources: ["internal_name", "external_name", "description", "active"],
      permissions: ["internal_name", "external_name", "description", "active"],
      "role-permissions": ["external_name", "internal_name", "active"],
      "role-menus": ["external_name", "internal_name", "active"],
      "role-modules": ["external_name", "internal_name", "active"],
      "module-resources": ["external_name", "internal_name", "active"],
      "user-roles": ["external_name", "internal_name", "active"],
      "menu-elements": ["external_name", "displayOrder", "description", "active"],
    }[catalogType] ?? [];
    const existingDefaults = mapped.filter((column) => availableColumns.includes(column));
    return existingDefaults.length ? existingDefaults : availableColumns.slice(0, 4);
  }, [catalogType, availableColumns]);

  const [visibleColumns, setVisibleColumns] = useState(() => {
    const stored = readStoredColumns(catalogType);
    const configuredFields = CATALOG_SCHEMAS[catalogType]?.createFields ?? [];
    const validStored = Array.isArray(stored)
      ? stored.filter((column) => ["id", ...configuredFields].includes(column))
      : null;
    return validStored?.length ? validStored : defaultColumns;
  });

  useEffect(() => {
    setMaxCharacters(readStoredNumber(catalogType));
    setCharacterDraft(String(readStoredNumber(catalogType)));
    setVisibleColumns((current) => {
      const stored = readStoredColumns(catalogType);
      const candidates = Array.isArray(stored) ? stored : current;
      const valid = candidates.filter((column) => availableColumns.includes(column));
      return valid.length ? [...new Set(valid)] : defaultColumns;
    });
  }, [catalogType, availableColumns, defaultColumns]);

  useEffect(() => {
    if (!columnsOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!columnsMenuRef.current?.contains(event.target)) setColumnsOpen(false);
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
    try {
      window.localStorage.setItem(
        `catalogTable:${catalogType}:visibleColumns`,
        JSON.stringify(visibleColumns),
      );
    } catch {
      // Persistencia opcional.
    }
  }, [catalogType, visibleColumns]);

  const columns = visibleColumns;

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = rows.filter((row) => {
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
  }, [rows, search, statusFilter, sorts]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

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
          window.localStorage.setItem(`catalogTable:${catalogType}:maxCharacters`, String(parsed));
        } catch {
          // Persistencia opcional.
        }
      }
    }
  };

  const commitCharacterLimit = () => {
    const parsed = /^\d+$/.test(characterDraft) ? Number(characterDraft) : 12;
    const clamped = Math.min(100, Math.max(4, parsed));
    setMaxCharacters(clamped);
    setCharacterDraft(String(clamped));
    try {
      window.localStorage.setItem(`catalogTable:${catalogType}:maxCharacters`, String(clamped));
    } catch {
      // Persistencia opcional.
    }
  };

  const toggleColumn = (column) => {
    if (column === "all") {
      setVisibleColumns([...availableColumns]);
      return;
    }
    if (column === "reset") {
      setVisibleColumns([...defaultColumns]);
      return;
    }
    setVisibleColumns((current) =>
      current.includes(column)
        ? current.filter((item) => item !== column)
        : [...current, column],
    );
  };

  return (
    <div className="catalog-table">
      <CatalogToolbar
        catalogType={catalogType}
        search={search}
        onSearch={(event) => { setSearch(event.target.value); setPage(1); }}
        statusFilter={statusFilter}
        onStatusFilter={(event) => { setStatusFilter(event.target.value); setPage(1); }}
        availableColumns={availableColumns}
        visibleColumns={visibleColumns}
        defaultColumns={defaultColumns}
        onVisibleColumns={toggleColumn}
        labelFor={labelFor}
        columnsOpen={columnsOpen}
        onColumnsOpen={() => setColumnsOpen((open) => !open)}
        columnSearch={columnSearch}
        onColumnSearch={setColumnSearch}
        characterDraft={characterDraft}
        onCharacterChange={updateCharacterLimit}
        onCharacterCommit={commitCharacterLimit}
        loading={loading}
        onRefresh={onRefresh}
        onClearSort={clearSorts}
        onCreate={() => onCreate?.()}
        canCreate={canCreate}
        canCreateLabel={createLabel}
        onReplace={onReplace}
        canReplace={canReplace}
        replaceLabel={replaceLabel}
        menuRef={columnsMenuRef}
      />

      <div className="table-container generic-entity-table">
        {loading ? (
          <div className="empty-state" role="status">Cargando registros...</div>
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
                  <th key={column} scope="col" aria-sort={
                    getSortForColumn(column)
                      ? getSortForColumn(column).direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }>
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
                      {labelFor(catalogType, column)}
                      {getSortForColumn(column) ? (
                        <span className="catalog-sort__indicator" aria-hidden="true">
                          {getSortForColumn(column).direction === "asc"
                            ? <ArrowUp size={14} />
                            : <ArrowDown size={14} />}
                          <span>{getSortPriority(column)}</span>
                        </span>
                      ) : (
                        <ArrowDownUp className="catalog-sort__inactive" size={14} aria-hidden="true" />
                      )}
                    </button>
                  </th>
                ))}
                <th scope="col" className="catalog-actions-column">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((row, index) => (
                <tr key={row.id ?? index}>
                  {columns.map((column) => (
                    <td key={column}>
                      {column === "active" ? (
                        <span className={`catalog-status ${row.active ? "catalog-status--active" : "catalog-status--inactive"}`}>
                          {row.active ? "Activo" : "Inactivo"}
                        </span>
                      ) : (
                        (() => {
                          const formatted = formatValue(row[column]);
                          const truncated = truncateValue(row[column], maxCharacters);
                          const needsModal = truncated !== formatted && formatted !== "—";
                          return (
                            <button
                              type="button"
                              className={`catalog-cell-value ${needsModal ? "catalog-cell-value--truncated" : ""} ${column === "id" ? "catalog-uuid" : ""}`}
                              disabled={!needsModal}
                              onClick={() => needsModal && setCellModal({
                                catalogType,
                                column,
                                value: row[column],
                              })}
                              title={needsModal ? "Ver valor completo" : undefined}
                            >
                              {truncated}
                            </button>
                          );
                        })()
                      )}
                    </td>
                  ))}
                  <td className="catalog-actions">
                    <button type="button" className="tooltip catalog-action--view" data-tooltip="Ver" onClick={() => onView(row)} aria-label="Ver registro">
                      <Eye size={17} aria-hidden="true" />
                    </button>
                    {canEdit && <button type="button" className="tooltip catalog-action--edit" data-tooltip="Editar" onClick={() => onEdit(row)} aria-label="Editar registro">
                      <Pencil size={17} aria-hidden="true" />
                    </button>}
                    {canStatus && <button
                      type="button"
                      className={`tooltip ${row.active ? "catalog-action--delete" : "catalog-action--restore"}`}
                      data-tooltip={row.active ? "Desactivar" : "Reactivar"}
                      onClick={() => onStatus(row)}
                      aria-label={row.active ? "Desactivar registro" : "Reactivar registro"}
                    >
                      {row.active ? <Trash2 size={17} aria-hidden="true" /> : <RotateCcw size={17} aria-hidden="true" />}
                    </button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="catalog-pagination">
        <span>{filteredRows.length} registro(s)</span>
        <button type="button" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Anterior</button>
        <span>Pagina {safePage} de {pageCount}</span>
        <button type="button" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>Siguiente</button>
      </div>
      {cellModal && (
        <CellValueModal
          isOpen
          catalogType={cellModal.catalogType}
          column={cellModal.column}
          value={cellModal.value}
          onClose={() => setCellModal(null)}
        />
      )}
    </div>
  );
}
