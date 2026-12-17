import { Download, Play, RotateCw, Trash2 } from "lucide-react";
import NavigationSidebarPreview from "./NavigationSidebarPreview";
import NavigationSubjectControls from "./NavigationSubjectControls";

const METRICS = [
  ["applications", "Aplicaciones"],
  ["menus", "Menús"],
  ["itemOccurrences", "Elementos"],
  ["uniqueItems", "Elementos únicos"],
  ["distinctRoutes", "Rutas distintas"],
  ["sharedRoutes", "Rutas compartidas"],
];

export default function NavigationSimulationPane({
  idPrefix,
  title,
  description,
  slot,
  users,
  applications,
  onCopy,
  onExport,
  onRunStart,
  highlightedEntityKey,
  compact = false,
}) {
  const hasResult = Boolean(slot.state.result);

  const run = async () => {
    onRunStart?.();
    await slot.run();
  };

  return (
    <section
      className={`navigation-simulator__pane${compact ? " navigation-simulator__pane--compact" : ""}`}
      aria-labelledby={`${idPrefix}-title`}
    >
      <header className="navigation-simulator__pane-header">
        <div>
          <h2 id={`${idPrefix}-title`}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </header>

      <NavigationSubjectControls
        idPrefix={idPrefix}
        subjectType={slot.subjectType}
        onSubjectTypeChange={slot.setSubjectType}
        users={users}
        roles={slot.roles}
        rolesLoading={slot.rolesLoading}
        rolesError={slot.rolesError}
        subjectId={slot.subjectId}
        onSubjectIdChange={slot.setSubjectId}
        roleApplicationId={slot.roleApplicationId}
        onRoleApplicationChange={slot.setRoleApplicationId}
        applications={applications}
        applicationFilterOptions={slot.applicationFilterOptions}
        applicationFilterId={slot.applicationFilterId}
        onApplicationFilterChange={slot.setApplicationFilterId}
        hasResult={hasResult}
      />

      <div className="navigation-simulator__actions">
        <button
          type="button"
          className="navigation-simulator__primary-action"
          onClick={run}
          disabled={
            slot.state.loading ||
            !slot.subjectId ||
            (slot.subjectType === "role" && !slot.roleApplicationId)
          }
        >
          <Play size={16} aria-hidden="true" />
          {slot.state.loading
            ? "Consultando..."
            : hasResult
              ? "Ejecutar de nuevo"
              : "Simular"}
        </button>
        {hasResult && (
          <>
            <button
              type="button"
              onClick={run}
              disabled={slot.state.loading}
              title="Volver a consultar el endpoint"
            >
              <RotateCw size={15} aria-hidden="true" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => onExport("json", slot.visibleResult)}
              disabled={!slot.visibleResult}
            >
              <Download size={15} aria-hidden="true" />
              JSON
            </button>
            <button
              type="button"
              onClick={() => onExport("txt", slot.visibleResult)}
              disabled={!slot.visibleResult}
            >
              <Download size={15} aria-hidden="true" />
              TXT
            </button>
          </>
        )}
        <button
          type="button"
          onClick={slot.clear}
          disabled={!slot.subjectId && !slot.state.result}
        >
          <Trash2 size={15} aria-hidden="true" />
          Limpiar
        </button>
      </div>

      {slot.state.loading && (
        <p className="navigation-simulator__loading" role="status">
          Consultando la configuración de navegación sin modificar la sesión
          actual...
        </p>
      )}
      {slot.state.error && (
        <div className="navigation-simulator__error" role="alert">
          <strong>No se pudo completar la simulación.</strong>
          <span>{slot.state.error.message}</span>
        </div>
      )}

      {slot.visibleResult && (
        <>
          <div className="navigation-simulator__metrics" aria-label="Métricas">
            {METRICS.map(([key, label]) => (
              <article key={key}>
                <strong>{slot.visibleResult.metrics[key]}</strong>
                <span>{label}</span>
              </article>
            ))}
          </div>
          {slot.visibleResult.diagnostics.length > 0 && (
            <details className="navigation-simulator__diagnostics">
              <summary>
                Observaciones de datos ({slot.visibleResult.diagnostics.length})
              </summary>
              <ul>
                {slot.visibleResult.diagnostics.map((diagnostic, index) => (
                  <li
                    key={`${diagnostic.type}-${diagnostic.entityId ?? index}`}
                  >
                    {diagnostic.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <NavigationSidebarPreview
            simulation={slot.visibleResult}
            onCopy={onCopy}
            highlightedEntityKey={highlightedEntityKey}
            compact={compact}
          />
        </>
      )}
    </section>
  );
}
