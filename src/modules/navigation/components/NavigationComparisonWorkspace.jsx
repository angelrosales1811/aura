import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Download,
  GitCompareArrows,
  Trash2,
} from "lucide-react";
import NavigationSimulationPane from "./NavigationSimulationPane";
import {
  compareNavigationResults,
  getComparisonEntries,
} from "../utils/navigationComparisonModel";

const CATEGORY_LABELS = {
  application: "Aplicación",
  menu: "Menú",
  "menu-association": "Asociación de menú",
  item: "Elemento",
  "item-association": "Asociación menú-elemento",
  inconsistency: "Inconsistencia",
};

const STATUS_LABELS = {
  matched: "Coincidente",
  "only-a": "Solo en A",
  "only-b": "Solo en B",
  modified: "Modificado",
  inconsistent: "Inconsistente",
};

function displayValue(value) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function entryDescription(entry) {
  if (entry.category === "inconsistency") return entry.message;
  const context =
    entry.a?.menuName ??
    entry.b?.menuName ??
    entry.a?.applicationId ??
    entry.b?.applicationId;
  return context ? `${entry.label} · ${context}` : entry.label;
}

function ComparisonEntry({ entry, selected, onSelect }) {
  return (
    <details
      className={`navigation-comparison__entry navigation-comparison__entry--${entry.status}${selected ? " is-selected" : ""}`}
      onToggle={(event) => {
        if (event.currentTarget.open) onSelect(entry);
      }}
    >
      <summary>
        <span className="navigation-comparison__status">
          {STATUS_LABELS[entry.status] ?? entry.status}
        </span>
        <span className="navigation-comparison__entry-label">
          {entryDescription(entry)}
        </span>
        {entry.entityId && <code>{entry.entityId}</code>}
      </summary>
      <div className="navigation-comparison__entry-details">
        {entry.differences?.length > 0 ? (
          <dl>
            {entry.differences.map((difference) => (
              <div key={difference.field}>
                <dt>{difference.field}</dt>
                <dd>
                  <span>
                    <b>A</b>{" "}
                    {displayValue(difference.valueA ?? difference.value)}
                  </span>
                  <span>
                    <b>B</b>{" "}
                    {displayValue(
                      difference.valueB ?? difference.conflictingValue,
                    )}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>
            {entry.status === "inconsistent"
              ? entry.message
              : entry.status === "only-a"
                ? "Este registro solo aparece en la simulación A."
                : entry.status === "only-b"
                  ? "Este registro solo aparece en la simulación B."
                  : "Los datos coinciden en ambas simulaciones."}
          </p>
        )}
        {entry.a?.applicationId !== undefined ||
        entry.b?.applicationId !== undefined ? (
          <p>
            Aplicación: A {displayValue(entry.a?.applicationId)} · B{" "}
            {displayValue(entry.b?.applicationId)}
          </p>
        ) : null}
        {entry.a?.menuName || entry.b?.menuName ? (
          <p>
            Menú: A {displayValue(entry.a?.menuName)} · B{" "}
            {displayValue(entry.b?.menuName)}
          </p>
        ) : null}
      </div>
    </details>
  );
}

function getHighlightedEntity(entry, simulationA, simulationB) {
  if (entry?.category === "menu" || entry?.category === "item") {
    return entry.key;
  }
  const association = entry?.a ?? entry?.b;
  if (entry?.category === "menu-association") {
    return association?.menuKey ?? "";
  }
  if (entry?.category === "item-association" && association) {
    const simulations = [simulationA, simulationB];
    for (const simulation of simulations) {
      const menu = simulation?.menus.find(
        (candidate) =>
          candidate.applicationId === association.applicationId &&
          candidate.id === association.menuId,
      );
      const item = menu?.items.find(
        (candidate) => candidate.id === association.itemId,
      );
      if (item) return item.entityKey;
    }
  }
  return "";
}

function isSelectedEntry(selected, entry) {
  if (!selected) return false;
  return (
    selected.category === entry.category &&
    (selected.key ?? selected.entityId ?? selected.message) ===
      (entry.key ?? entry.entityId ?? entry.message)
  );
}

export default function NavigationComparisonWorkspace({
  slotA,
  slotB,
  users,
  applications,
  onCopy,
  onExport,
}) {
  const [comparisonReady, setComparisonReady] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("changes");
  const [search, setSearch] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);
  const canCompare =
    Boolean(slotA.state.result) &&
    Boolean(slotB.state.result) &&
    !slotA.state.loading &&
    !slotB.state.loading;
  const comparison = useMemo(() => {
    if (!comparisonReady || !slotA.visibleResult || !slotB.visibleResult) {
      return null;
    }
    return compareNavigationResults(slotA.visibleResult, slotB.visibleResult);
  }, [comparisonReady, slotA.visibleResult, slotB.visibleResult]);
  const entries = useMemo(
    () => (comparison ? getComparisonEntries(comparison) : []),
    [comparison],
  );
  const filteredEntries = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return entries.filter((entry) => {
      if (categoryFilter && entry.category !== categoryFilter) return false;
      if (statusFilter === "changes" && entry.status === "matched")
        return false;
      if (
        statusFilter !== "changes" &&
        statusFilter &&
        entry.status !== statusFilter
      ) {
        return false;
      }
      if (
        needle &&
        ![
          entry.label,
          entry.entityId,
          entry.message,
          entry.category,
          entry.a?.applicationId,
          entry.b?.applicationId,
          entry.a?.menuName,
          entry.b?.menuName,
          ...(entry.differences ?? []).flatMap((difference) => [
            difference.field,
            difference.valueA,
            difference.valueB,
            difference.value,
            difference.conflictingValue,
          ]),
        ]
          .filter(Boolean)
          .some((value) => String(value).toLocaleLowerCase().includes(needle))
      ) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, entries, search, statusFilter]);
  const highlightedEntityKey = getHighlightedEntity(
    selectedEntry,
    slotA.visibleResult,
    slotB.visibleResult,
  );

  const compare = () => {
    setSelectedEntry(null);
    setComparisonReady(true);
  };
  const clear = () => {
    slotA.clear();
    slotB.clear();
    setComparisonReady(false);
    setSelectedEntry(null);
  };
  const swap = () => {
    slotA.swapWith(slotB);
    setComparisonReady(false);
    setSelectedEntry(null);
  };

  return (
    <div className="navigation-comparison">
      <div className="navigation-comparison__panes">
        <NavigationSimulationPane
          idPrefix="navigation-comparison-a"
          title="Simulación A"
          description="Selecciona el primer usuario o rol."
          slot={slotA}
          users={users}
          applications={applications}
          onCopy={onCopy}
          onExport={onExport}
          onRunStart={() => setComparisonReady(false)}
          highlightedEntityKey={highlightedEntityKey}
          compact
        />
        <NavigationSimulationPane
          idPrefix="navigation-comparison-b"
          title="Simulación B"
          description="Selecciona el segundo usuario o rol."
          slot={slotB}
          users={users}
          applications={applications}
          onCopy={onCopy}
          onExport={onExport}
          onRunStart={() => setComparisonReady(false)}
          highlightedEntityKey={highlightedEntityKey}
          compact
        />
      </div>

      <div className="navigation-comparison__actions">
        <button
          type="button"
          onClick={swap}
          disabled={slotA.state.loading || slotB.state.loading}
        >
          <ArrowLeftRight size={16} aria-hidden="true" />
          Intercambiar A / B
        </button>
        <button type="button" onClick={clear}>
          <Trash2 size={16} aria-hidden="true" />
          Limpiar ambos
        </button>
        <button
          type="button"
          className="navigation-simulator__primary-action"
          onClick={compare}
          disabled={!canCompare}
        >
          <GitCompareArrows size={16} aria-hidden="true" />
          Comparar resultados
        </button>
        {comparison && (
          <>
            <button
              type="button"
              onClick={() =>
                onExport(
                  "json",
                  slotA.visibleResult,
                  slotB.visibleResult,
                  comparison,
                )
              }
            >
              <Download size={15} aria-hidden="true" />
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() =>
                onExport(
                  "txt",
                  slotA.visibleResult,
                  slotB.visibleResult,
                  comparison,
                )
              }
            >
              <Download size={15} aria-hidden="true" />
              Exportar TXT
            </button>
          </>
        )}
      </div>

      {comparison && (
        <section
          className="navigation-comparison__results"
          aria-label="Resultados de la comparación"
        >
          <header className="navigation-comparison__results-header">
            <div>
              <h2>Resultados de comparación</h2>
              <p>
                {comparison.isEquivalent
                  ? "Las configuraciones de navegación son equivalentes."
                  : "Se encontraron diferencias entre las configuraciones."}
              </p>
            </div>
            <strong
              className={
                comparison.isEquivalent
                  ? "navigation-comparison__equivalent"
                  : "navigation-comparison__different"
              }
            >
              {comparison.isEquivalent ? "Sin diferencias" : "Con diferencias"}
            </strong>
          </header>

          <div className="navigation-comparison__metrics">
            <article>
              <strong>{comparison.metrics.menusMatched}</strong>
              <span>Menús coincidentes</span>
            </article>
            <article>
              <strong>{comparison.metrics.applications}</strong>
              <span>Aplicaciones comparadas</span>
            </article>
            <article>
              <strong>
                {comparison.metrics.menusOnlyA + comparison.metrics.menusOnlyB}
              </strong>
              <span>Menús exclusivos</span>
            </article>
            <article>
              <strong>{comparison.metrics.menusModified}</strong>
              <span>Menús modificados</span>
            </article>
            <article>
              <strong>{comparison.metrics.itemsMatched}</strong>
              <span>Elementos coincidentes</span>
            </article>
            <article>
              <strong>
                {comparison.metrics.itemsOnlyA + comparison.metrics.itemsOnlyB}
              </strong>
              <span>Elementos exclusivos</span>
            </article>
            <article>
              <strong>{comparison.metrics.itemsModified}</strong>
              <span>Elementos modificados</span>
            </article>
            <article>
              <strong>{comparison.metrics.inconsistencies}</strong>
              <span>Inconsistencias</span>
            </article>
          </div>

          <div className="navigation-comparison__filters">
            <label>
              <span>Tipo</span>
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="">Todas las categorías</option>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Estado</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="changes">Solo diferencias</option>
                <option value="">Todos los estados</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="navigation-comparison__search">
              <span>Buscar</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre, UUID, ruta o campo"
              />
            </label>
          </div>

          {filteredEntries.length ? (
            <div className="navigation-comparison__entry-list">
              {filteredEntries.map((entry, index) => (
                <ComparisonEntry
                  key={`${entry.category}-${entry.key ?? entry.entityId ?? index}`}
                  entry={entry}
                  selected={isSelectedEntry(selectedEntry, entry)}
                  onSelect={setSelectedEntry}
                />
              ))}
            </div>
          ) : (
            <p className="navigation-comparison__empty">
              {comparison.isEquivalent &&
              statusFilter === "changes" &&
              !categoryFilter &&
              !search.trim()
                ? "No se encontraron diferencias."
                : "No hay resultados para los filtros seleccionados."}
            </p>
          )}
        </section>
      )}
      {!comparison && (
        <p className="navigation-comparison__hint" role="status">
          Ejecuta ambas simulaciones y selecciona “Comparar resultados”.
        </p>
      )}
    </div>
  );
}
