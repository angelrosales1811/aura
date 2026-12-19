import { useEffect, useRef, useState } from "react";
import CatalogToolbar from "../../../shared/components/CatalogToolbar";
import { calculateAuditPagination } from "../../../shared/utils/auditModel";
import NavigationQueryFilters from "./NavigationQueryFilters";
import {
  HISTORY_COLUMNS,
  HISTORY_COLUMN_KEYS,
  DEFAULT_HISTORY_COLUMNS,
} from "../utils/navigationHistoryColumns";

const RESULT_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "true", label: "Exitosos" },
  { value: "false", label: "Fallidos" },
];

export function AuditFilters({
  userId,
  onUserChange,
  users,
  usersLoading,
  dates,
  dateError,
  onDatesChange,
  onPreset,
  onClear,
  onSubmit,
  action,
  onAction,
  actions,
  loading,
  hasData,
  onRefresh,
  onExport,
  search,
  onSearch,
  result,
  onResult,
  visibleColumns,
  onVisibleColumns,
  maxCharacters,
  onMaxCharacters,
  onClearSort,
}) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columnSearch, setColumnSearch] = useState("");
  const [characterDraft, setCharacterDraft] = useState(String(maxCharacters));
  const menuRef = useRef(null);

  useEffect(() => {
    if (!columnsOpen) return undefined;
    const closeOutside = (event) => {
      if (!menuRef.current?.contains(event.target)) setColumnsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setColumnsOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [columnsOpen]);

  const changeCharacters = (value) => {
    setCharacterDraft(value);
    if (/^\d+$/.test(value) && Number(value) >= 4 && Number(value) <= 100) {
      onMaxCharacters(Number(value));
    }
  };
  const commitCharacters = () => {
    const value = /^\d+$/.test(characterDraft) ? Number(characterDraft) : 20;
    const clamped = Math.min(100, Math.max(4, value));
    setCharacterDraft(String(clamped));
    onMaxCharacters(clamped);
  };

  return (
    <div className="catalog-controls-panel">
      <NavigationQueryFilters
        userId={userId}
        onUserChange={(value) => {
          setColumnsOpen(false);
          onUserChange(value);
        }}
        users={users}
        dates={dates}
        dateError={dateError}
        onDatesChange={onDatesChange}
        onPreset={onPreset}
        onClear={() => {
          setColumnsOpen(false);
          onClear();
        }}
        onSubmit={onSubmit}
        loading={loading}
      />
      {usersLoading && <div role="status">Cargando usuarios...</div>}
      {userId && hasData && !loading && (
        <CatalogToolbar
          catalogType="historial-navegacion"
          className="audit-history__filters"
          showEntityFilterWithoutApplication
          entityFilter={{
            label: "Acción",
            value: action,
            onChange: onAction,
            options: actions.map((value) => ({ id: value })),
            labelFor: (option) => option.id,
            emptyOptionLabel: "TODOS",
            allowEmptyOptions: true,
            loading,
            disabled: !hasData,
          }}
          search={search}
          onSearch={(event) => onSearch(event.target.value)}
          statusLabel="Resultado"
          statusOptions={RESULT_OPTIONS}
          statusFilter={result}
          onStatusFilter={(event) => onResult(event.target.value)}
          availableColumns={HISTORY_COLUMN_KEYS}
          visibleColumns={visibleColumns}
          defaultColumns={DEFAULT_HISTORY_COLUMNS}
          onVisibleColumns={onVisibleColumns}
          labelFor={(key) =>
            HISTORY_COLUMNS.find((column) => column.key === key)?.label ?? key
          }
          columnsOpen={columnsOpen}
          onColumnsOpen={() => setColumnsOpen((open) => !open)}
          columnSearch={columnSearch}
          onColumnSearch={setColumnSearch}
          characterDraft={characterDraft}
          onCharacterChange={changeCharacters}
          onCharacterCommit={commitCharacters}
          loading={loading}
          onRefresh={onRefresh}
          onExport={onExport}
          onClearSort={onClearSort}
          exportDisabled={loading || !hasData}
          menuRef={menuRef}
        />
      )}
    </div>
  );
}

export function AuditPagination({ data, onPage, onLimit }) {
  const { totalPages, start, end } = calculateAuditPagination(data);
  return (
    <nav
      className="audit-history__pagination"
      aria-label="Paginación del historial"
    >
      <span>
        {start}–{end} de {data.total} eventos · Página {data.page} de{" "}
        {totalPages || 0}
      </span>
      <div className="audit-history__actions">
        <button
          type="button"
          onClick={() => onPage(1)}
          disabled={data.page <= 1}
        >
          Primera
        </button>
        <button
          type="button"
          onClick={() => onPage(data.page - 1)}
          disabled={data.page <= 1}
        >
          Anterior
        </button>
        <button
          type="button"
          onClick={() => onPage(data.page + 1)}
          disabled={!totalPages || data.page >= totalPages}
        >
          Siguiente
        </button>
        <button
          type="button"
          onClick={() => onPage(totalPages)}
          disabled={!totalPages || data.page >= totalPages}
        >
          Última
        </button>
        <label className="audit-history__field">
          Por página
          <select
            value={data.limit}
            onChange={(event) => onLimit(Number(event.target.value))}
          >
            {[10, 20, 50, 100].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>
    </nav>
  );
}
