import { Columns3, Plus, RefreshCw } from "lucide-react";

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
  onClearSort,
  onCreate,
  canCreate,
  canCreateLabel,
  onReplace,
  canReplace = false,
  replaceLabel,
  menuRef,
}) {
  const filteredColumns = availableColumns.filter((column) =>
    labelFor(catalogType, column)
      .toLowerCase()
      .includes(columnSearch.trim().toLowerCase()),
  );

  return (
    <section
      className="catalog-toolbar"
      aria-label={`Controles del catalogo ${catalogType}`}
    >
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
            <input
              className="catalog-columns-selector__search"
              value={columnSearch}
              onChange={(event) => onColumnSearch(event.target.value)}
              placeholder="Buscar columnas..."
              aria-label="Buscar columnas"
            />
            <div className="catalog-columns-selector__list">
              {filteredColumns.length === 0 ? (
                <p className="catalog-columns-selector__empty" role="status">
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
                    <span>{labelFor(catalogType, column)}</span>
                  </label>
                ))
              )}
            </div>
            <div className="catalog-columns-selector__actions">
              <button type="button" onClick={() => onVisibleColumns("all")}>
                Todas
              </button>
              <button type="button" onClick={() => onVisibleColumns("reset")}>
                Restablecer
              </button>
            </div>
          </div>
        )}
      </div>

      <label className="catalog-toolbar__control catalog-toolbar__status">
        <span>Estado</span>
        <select
          className="catalog-toolbar__field"
          value={statusFilter}
          onChange={onStatusFilter}
        >
          <option value="all">Todos</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
        </select>
      </label>

      <label className="catalog-toolbar__control catalog-toolbar__characters">
        <span>Caracteres por celda</span>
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

      <div className="catalog-toolbar__control catalog-toolbar__action">
        <span aria-hidden="true">Accion</span>
        <button
          className="catalog-refresh"
          type="button"
          onClick={() => {
            onClearSort();
            onRefresh();
          }}
          disabled={loading}
          aria-label="Restablecer ordenamientos y actualizar tabla"
        >
          <RefreshCw size={16} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      {canCreate && (
        <div className="catalog-toolbar__control catalog-toolbar__action">
          <span aria-hidden="true">Accion</span>
          <button
            className="catalog-add-button"
            type="button"
            onClick={onCreate}
            aria-label={`Crear ${canCreateLabel}`}
          >
            <Plus size={18} aria-hidden="true" />
            Nuevo
          </button>
        </div>
      )}

      {canReplace && (
        <div className="catalog-toolbar__control catalog-toolbar__action">
          <span aria-hidden="true">Accion</span>
          <button
            className="catalog-add-button"
            type="button"
            onClick={onReplace}
            aria-label={replaceLabel ?? "Reemplazar relaciones"}
            disabled={loading}
          >
            Reemplazar
          </button>
        </div>
      )}
    </section>
  );
}
