import { Columns3, Link2, Plus, RefreshCw, Upload } from "lucide-react";
import { formatInputLabel } from "../utils/formatInputLabel";
import ApplicationSelect from "./ApplicationSelect";

export default function CatalogToolbar({
  catalogType,
  search,
  onSearch,
  statusFilter,
  onStatusFilter,
  availableColumns,
  visibleColumns,
  defaultColumns,
  onVisibleColumns,
  labelFor,
  columnsOpen,
  onColumnsOpen,
  columnSearch,
  onColumnSearch,
  characterDraft,
  onCharacterChange,
  onCharacterCommit,
  loading,
  onRefresh,
  onExport,
  onClearSort,
  onCreate,
  canCreate,
  canCreateLabel,
  createAction = "create",
  onReplace,
  canReplace = false,
  replaceLabel,
  showApplicationFilter,
  applications = [],
  selectedApplicationId = "",
  onApplicationChange,
  applicationsLoading = false,
  entityFilter,
  showEntityFilterWithoutApplication = false,
  menuRef,
  className = "",
  statusLabel = "Estado",
  statusOptions = [
    { value: "all", label: "Todos" },
    { value: "active", label: "Activos" },
    { value: "inactive", label: "Inactivos" },
  ],
  exportDisabled = false,
}) {
  const filteredColumns = availableColumns.filter((column) =>
    labelFor(column).toLowerCase().includes(columnSearch.trim().toLowerCase()),
  );
  const showCatalogControls =
    !showApplicationFilter || Boolean(selectedApplicationId);
  const showEntityFilter =
    entityFilter &&
    ((showApplicationFilter && Boolean(selectedApplicationId)) ||
      (!showApplicationFilter && showEntityFilterWithoutApplication));

  return (
    <section
      className={`catalog-toolbar ${showApplicationFilter ? "catalog-toolbar--application-filter" : ""} ${showApplicationFilter && !showCatalogControls ? "catalog-toolbar--application-filter-only" : ""} ${showEntityFilter ? "catalog-toolbar--application-entity-filter" : ""} ${className}`}
      aria-label={`Controles del catalogo ${catalogType}`}
    >
      {showApplicationFilter && (
        <ApplicationSelect
          applications={applications}
          value={selectedApplicationId}
          onChange={onApplicationChange}
          loading={applicationsLoading}
        />
      )}

      {showCatalogControls && (
        <>
          {showEntityFilter && (
            <label className="catalog-toolbar__control catalog-toolbar__entity">
              <span>{formatInputLabel(entityFilter.label)}</span>
              <select
                className="catalog-toolbar__field"
                value={entityFilter.value}
                onChange={(event) => entityFilter.onChange(event.target.value)}
                disabled={
                  (showApplicationFilter && !selectedApplicationId) ||
                  entityFilter.loading ||
                  entityFilter.disabled ||
                  (!entityFilter.allowEmptyOptions &&
                    entityFilter.options.length === 0)
                }
              >
                <option value="">
                  {entityFilter.loading
                    ? "Cargando..."
                    : (entityFilter.emptyOptionLabel ??
                      (entityFilter.options.length
                        ? "Seleccione..."
                        : `Sin ${entityFilter.label.toLowerCase()} disponibles`))}
                </option>
                {entityFilter.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {entityFilter.labelFor(option)}
                  </option>
                ))}
              </select>
              {!entityFilter.loading &&
                !entityFilter.allowEmptyOptions &&
                entityFilter.options.length === 0 && (
                  <span className="catalog-toolbar__empty" role="status">
                    No hay {entityFilter.label.toLowerCase()} para esta
                    aplicación.
                  </span>
                )}
            </label>
          )}
          <label className="catalog-toolbar__control catalog-toolbar__search">
            <span>Buscar</span>
            <input
              className="catalog-toolbar__field"
              value={search}
              onChange={onSearch}
              placeholder="Buscar registros..."
            />
          </label>

          <div
            className="catalog-toolbar__control catalog-columns-selector"
            ref={menuRef}
          >
            <span>Columnas visibles</span>
            <button
              className="catalog-columns-selector__button catalog-toolbar__field"
              type="button"
              aria-expanded={columnsOpen}
              aria-controls={`catalog-columns-menu-${catalogType}`}
              onClick={onColumnsOpen}
            >
              <Columns3 size={16} aria-hidden="true" />
              Columnas ({visibleColumns.length}/{availableColumns.length})
            </button>
            {columnsOpen && (
              <div
                id={`catalog-columns-menu-${catalogType}`}
                className="catalog-columns-selector__menu"
                role="group"
                aria-label="Columnas visibles"
              >
                <div className="catalog-columns-selector__actions">
                  <button type="button" onClick={() => onVisibleColumns("all")}>
                    Todas
                  </button>
                  <button
                    type="button"
                    onClick={() => onVisibleColumns("reset")}
                  >
                    Restablecer
                  </button>
                </div>
                <input
                  className="catalog-columns-selector__search"
                  value={columnSearch}
                  onChange={(event) => onColumnSearch(event.target.value)}
                  placeholder="Buscar columnas..."
                  aria-label="Buscar Columnas"
                />
                <div className="catalog-columns-selector__list">
                  {filteredColumns.length === 0 ? (
                    <p
                      className="catalog-columns-selector__empty"
                      role="status"
                    >
                      No se encontraron columnas.
                    </p>
                  ) : (
                    filteredColumns.map((column) => (
                      <label
                        className={`catalog-columns-selector__option ${
                          visibleColumns.includes(column) ? "is-selected" : ""
                        }`}
                        key={column}
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns.includes(column)}
                          onChange={() => onVisibleColumns(column)}
                        />
                        <span>{formatInputLabel(labelFor(column))}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <label className="catalog-toolbar__control catalog-toolbar__status">
            <span>{statusLabel}</span>
            <select
              className="catalog-toolbar__field"
              value={statusFilter}
              onChange={onStatusFilter}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="catalog-toolbar__control catalog-toolbar__characters">
            <span>Caracteres</span>
            <input
              className="catalog-toolbar__field"
              type="number"
              min="4"
              max="100"
              step="1"
              value={characterDraft}
              onChange={(event) => onCharacterChange(event.target.value)}
              onBlur={onCharacterCommit}
              onKeyDown={(event) => {
                if (event.key === "Enter") onCharacterCommit();
              }}
            />
          </label>

          <div
            className="catalog-toolbar__actions"
            role="group"
            aria-label="Acciones del catálogo"
          >
            <button
              className="catalog-refresh tooltip catalog-icon-action"
              type="button"
              data-tooltip="Actualizar"
              onClick={() => {
                onClearSort();
                onRefresh();
              }}
              disabled={loading}
              aria-label="Restablecer ordenamientos y actualizar tabla"
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
            <button
              className="catalog-export-button tooltip catalog-icon-action"
              type="button"
              data-tooltip="Exportar a Excel"
              onClick={onExport}
              disabled={exportDisabled}
              aria-label="Exportar tabla a Excel"
            >
              <Upload size={16} aria-hidden="true" />
            </button>
            {canCreate && (
              <button
                className="catalog-add-button tooltip catalog-icon-action"
                type="button"
                data-tooltip={
                  createAction === "associate" ? "Asociar" : "Nuevo"
                }
                onClick={onCreate}
                aria-label={
                  createAction === "associate"
                    ? `Asociar ${canCreateLabel}`
                    : `Crear ${canCreateLabel}`
                }
              >
                {createAction === "associate" ? (
                  <Link2 size={18} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
              </button>
            )}
            {canReplace && (
              <button
                className="catalog-add-button catalog-replace-action"
                type="button"
                onClick={onReplace}
                aria-label={replaceLabel ?? "Reemplazar relaciones"}
                disabled={loading}
              >
                Reemplazar
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
