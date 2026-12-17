import { Eye } from "lucide-react";
import { useMemo, useState } from "react";
import CatalogCellValue from "../../../shared/components/CatalogCellValue";
import CatalogSortHeader from "../../../shared/components/CatalogSortHeader";
import CellValueModal from "../../../shared/components/CellValueModal";
import { formatDateTime } from "../../../shared/utils/formatDateTime";
import {
  HISTORY_COLUMNS,
  DEFAULT_HISTORY_COLUMNS,
} from "../utils/navigationHistoryColumns";
import {
  auditTransition,
  compareNavigationAudit,
  describeNavigationAction,
  navigationAuditMetrics,
  simulationSubject,
  sortAuditTimeline,
} from "../utils/navigationHistoryModel";

function short(value) {
  const text = String(value ?? "—");
  return text.length > 18 ? `${text.slice(0, 12)}…` : text;
}

function text(value) {
  return value == null
    ? "—"
    : typeof value === "object"
      ? JSON.stringify(value, null, 2)
      : String(value);
}

function JsonTree({ value, label = "Valor", depth = 0 }) {
  const [limit, setLimit] = useState(50);
  if (value === null || typeof value !== "object") {
    return (
      <span>
        <strong>{label}:</strong> <code>{JSON.stringify(value)}</code>
      </span>
    );
  }
  if (depth >= 40)
    return <span>{label}: profundidad máxima de visualización alcanzada.</span>;
  const entries = Object.entries(value);
  return (
    <details className="audit-history__json-node">
      <summary>
        {label}: {Array.isArray(value) ? "Arreglo" : "Objeto"} ({entries.length}
        )
      </summary>
      <div>
        {entries.slice(0, limit).map(([key, child]) => (
          <JsonTree key={key} value={child} label={key} depth={depth + 1} />
        ))}
        {entries.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((current) => current + 50)}
          >
            Mostrar más propiedades
          </button>
        )}
      </div>
    </details>
  );
}

export function AuditIdentifier({ value, onCopy }) {
  if (value === null || value === undefined || value === "") return "—";
  return (
    <span className="audit-history__identifier">
      <code title={String(value)}>{short(value)}</code>
      <button
        type="button"
        onClick={() => onCopy("Identificador", value)}
        aria-label={`Copiar ${value}`}
      >
        Copiar
      </button>
    </span>
  );
}

export function AuditResult({ success }) {
  return (
    <span
      className={success ? "audit-history__success" : "audit-history__failure"}
    >
      {success ? "Exitoso" : "Fallido"}
    </span>
  );
}

export function AuditTable({
  events,
  onSelect,
  applications,
  users,
  visibleColumns = DEFAULT_HISTORY_COLUMNS,
  maxCharacters = 20,
  sorts = [],
  onSort,
}) {
  const [cellModal, setCellModal] = useState(null);
  const name = (list, id) =>
    list.find((item) => String(item.id) === String(id))?.name ??
    list.find((item) => String(item.id) === String(id))?.fullName ??
    null;
  const cell = (column, value, options = {}) => (
    <CatalogCellValue
      value={value}
      formattedValue={options.displayValue}
      maxCharacters={maxCharacters}
      isIdentifier={options.identifier}
      alwaysOpen={options.identifier}
      onOpen={() =>
        setCellModal({ column, value, displayValue: options.displayValue })
      }
    />
  );
  const namedIdentifier = (list, id, label) => {
    const displayName = name(list, id);
    return (
      <span className="audit-history__named-identifier">
        {displayName && (
          <>
            {cell(label, displayName)}
            <span aria-hidden="true"> · </span>
          </>
        )}
        {cell(`ID de ${label.toLowerCase()}`, id, { identifier: true })}
      </span>
    );
  };
  const renderCell = (event, key) => {
    switch (key) {
      case "id":
        return cell("ID", event.id, { identifier: true });
      case "createdAt":
        return cell("Fecha", formatDateTime(event.createdAt));
      case "action":
        return cell("Acción", event.action, {
          displayValue: describeNavigationAction(event.action).label,
        });
      case "entityName":
        return cell("Entidad", event.entityName);
      case "recordId":
        return cell("Registro", event.recordId, { identifier: true });
      case "userId":
        return namedIdentifier(users, event.userId, "Usuario ejecutor");
      case "applicationId":
        return namedIdentifier(applications, event.applicationId, "Aplicación");
      case "success":
        return (
          <span
            className={`catalog-status ${event.success ? "catalog-status--active" : "audit-history__status--failed"}`}
          >
            {event.success ? "Exitoso" : "Fallido"}
          </span>
        );
      default:
        return null;
    }
  };
  const columns = HISTORY_COLUMNS.filter(({ key }) =>
    visibleColumns.includes(key),
  );
  return (
    <div className="catalog-table">
      <div className="table-container generic-entity-table">
        <table aria-label="Historial de navegación">
          <thead>
            <tr>
              {columns.map(({ key, label }) => (
                <CatalogSortHeader
                  key={key}
                  column={key}
                  label={label}
                  sorts={sorts}
                  onSort={onSort}
                />
              ))}
              <th scope="col" className="catalog-actions-column">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                {columns.map(({ key }) => (
                  <td key={key}>{renderCell(event, key)}</td>
                ))}
                <td className="catalog-actions">
                  <button
                    type="button"
                    className="catalog-action--view"
                    title="Consultar"
                    aria-label={`Consultar evento ${event.id}`}
                    onClick={() => onSelect(event)}
                  >
                    <Eye size={17} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cellModal && (
        <CellValueModal
          isOpen
          catalogType="Historial de navegación"
          column={cellModal.column}
          value={cellModal.value}
          displayValue={cellModal.displayValue}
          onClose={() => setCellModal(null)}
        />
      )}
    </div>
  );
}

export function AuditTimeline({
  events,
  onSelect,
  onCopy,
  ascending,
  onOrderChange,
}) {
  const groups = useMemo(() => {
    const sorted = sortAuditTimeline(events, ascending);
    const result = new Map();
    sorted.forEach((event) => {
      const time = Date.parse(event.createdAt);
      const date = Number.isFinite(time)
        ? `${new Date(time).toISOString().slice(0, 10)} UTC`
        : "Fecha no disponible";
      if (!result.has(date)) result.set(date, []);
      result.get(date).push(event);
    });
    return [...result];
  }, [ascending, events]);
  const firstEvent = events[0];
  const hasSharedRecord =
    firstEvent?.entityName &&
    firstEvent.recordId != null &&
    firstEvent.recordId !== "" &&
    events.every(
      (event) =>
        event.entityName === firstEvent.entityName &&
        event.recordId === firstEvent.recordId,
    );
  return (
    <section className="audit-history__card audit-history__timeline-view">
      <div className="audit-history__section-header">
        <div>
          <h2>Línea de Tiempo</h2>
          <p>
            Secuencia de eventos de la página cargada; no representa el
            historial completo.
          </p>
        </div>
        <button type="button" onClick={() => onOrderChange(!ascending)}>
          {ascending ? "Más antiguos primero" : "Más recientes primero"}
        </button>
      </div>
      {events.length > 0 && (
        <div className="audit-history__timeline-context">
          {hasSharedRecord ? (
            <>
              <span>Entidad · {firstEvent.entityName}</span>
              <div>
                <code>{firstEvent.recordId}</code>
                <button
                  type="button"
                  onClick={() => onCopy("Identificador", firstEvent.recordId)}
                  aria-label="Copiar identificador del registro"
                >
                  Copiar
                </button>
              </div>
            </>
          ) : (
            <span>La página contiene varias entidades o registros.</span>
          )}
        </div>
      )}
      <div className="audit-history__timeline-track">
        {groups.map(([date, group]) => (
          <section key={date} className="audit-history__timeline">
            <h3>{date}</h3>
            {group.map((event) => {
              const transition = auditTransition(event);
              return (
                <article key={event.id}>
                  <small>
                    {formatDateTime(event.createdAt)} · #{event.id}
                  </small>
                  <strong title={describeNavigationAction(event.action).label}>
                    {event.action}
                  </strong>
                  {!hasSharedRecord && (
                    <span>
                      {event.entityName ?? "Entidad no disponible"} ·{" "}
                      <AuditIdentifier value={event.recordId} onCopy={onCopy} />
                    </span>
                  )}
                  <span>
                    Ejecutor:{" "}
                    <AuditIdentifier value={event.userId} onCopy={onCopy} /> ·{" "}
                    <AuditResult success={event.success} />
                  </span>
                  <span
                    className={
                      transition === "Transición no disponible"
                        ? "audit-history__timeline-unavailable"
                        : "audit-history__timeline-transition"
                    }
                  >
                    {transition}
                  </span>
                  <button type="button" onClick={() => onSelect(event)}>
                    Inspeccionar
                  </button>
                </article>
              );
            })}
          </section>
        ))}
      </div>
    </section>
  );
}

export function AuditSimulationActivity({ events, onSelect, onCopy }) {
  const simulations = events.filter(
    (event) => describeNavigationAction(event.action).category === "simulation",
  );
  const metrics = navigationAuditMetrics(simulations);
  return (
    <section className="audit-history__card">
      <h2>Actividad de Simulación</h2>
      <p>
        Consultas administrativas de la página cargada y filtros locales
        aplicados.
      </p>
      <div className="audit-history__metrics">
        {[
          ["Por usuario", metrics.userSimulations],
          ["Por rol", metrics.roleSimulations],
          ["Exitosas", metrics.success],
          ["Fallidas", metrics.failed],
        ].map(([label, count]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{count}</strong>
          </article>
        ))}
      </div>
      {!simulations.length && (
        <p>No hay simulaciones en los registros mostrados.</p>
      )}
      {simulations.map((event) => {
        const subject = simulationSubject(event);
        return (
          <article className="audit-history__simulation" key={event.id}>
            <div>
              <strong>
                {describeNavigationAction(event.action).label} · #{event.id}
              </strong>
              <span>
                {formatDateTime(event.createdAt)} ·{" "}
                <AuditResult success={event.success} />
              </span>
              <span>
                Ejecutor:{" "}
                <AuditIdentifier value={event.userId} onCopy={onCopy} />
              </span>
              <span>
                {subject?.type ?? "Sujeto"} simulado:{" "}
                <AuditIdentifier value={subject?.id} onCopy={onCopy} />
              </span>
              <span>
                Aplicación:{" "}
                <AuditIdentifier value={event.applicationId} onCopy={onCopy} />{" "}
                · IP: <AuditIdentifier value={event.ip} onCopy={onCopy} />
              </span>
            </div>
            <button type="button" onClick={() => onSelect(event)}>
              Detalles
            </button>
          </article>
        );
      })}
    </section>
  );
}

export function AuditDetails({ event, onClose, onCompare, onCopy }) {
  if (!event) return null;
  const subject = simulationSubject(event);
  const rows = [
    ["ID", event.id],
    ["Fecha", formatDateTime(event.createdAt)],
    ["Acción", event.action],
    ["Entidad", event.entityName],
    ["Registro", event.recordId],
    ["Usuario ejecutor", event.userId],
    ["Aplicación", event.applicationId],
    ["IP", event.ip],
    ["Resultado", event.success ? "Exitoso" : "Fallido"],
    ...(subject ? [[`${subject.type} simulado`, subject.id]] : []),
  ];
  return (
    <aside
      className="audit-history__card audit-history__details"
      aria-label="Detalles del evento"
    >
      <div className="audit-history__section-header">
        <h2>Evento #{event.id}</h2>
        <button type="button" onClick={onClose}>
          Cerrar
        </button>
      </div>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value == null ? (
                "—"
              ) : (
                <>
                  <span>{String(value)}</span>{" "}
                  <button type="button" onClick={() => onCopy(label, value)}>
                    Copiar
                  </button>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onCompare}>
        Ver diferencias
      </button>
      {[
        ["Estado anterior", event.oldValues],
        ["Estado posterior", event.newValues],
      ].map(([label, value]) => (
        <details key={label}>
          <summary>{label}</summary>
          {value === null ? (
            <p>{label} no disponible.</p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onCopy(label, JSON.stringify(value, null, 2))}
              >
                Copiar JSON
              </button>
              <JsonTree key={`${event.id}-${label}`} value={value} />
            </>
          )}
        </details>
      ))}
    </aside>
  );
}

export function AuditComparison({ event, onCopy, itemNames }) {
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(100);
  const result = useMemo(() => {
    if (!event) return null;
    try {
      return { value: compareNavigationAudit(event), error: null };
    } catch (error) {
      return { value: null, error };
    }
  }, [event]);
  if (!event)
    return (
      <div className="audit-history__card">
        Selecciona un evento del historial para comparar sus valores.
      </div>
    );
  if (result.error)
    return (
      <div className="audit-history__error" role="alert">
        No se pudieron comparar los valores de este evento.
      </div>
    );
  const { differences, issues } = result.value;
  const changed = differences.filter((entry) => entry.type !== "UNCHANGED");
  const functional = changed.filter((entry) => !entry.metadata);
  const metadata = changed.filter((entry) => entry.metadata);
  const reordered = functional.filter(
    (entry) => entry.field === "displayOrder" && entry.type === "MODIFIED",
  ).length;
  const isModification =
    describeNavigationAction(event.action).category === "modification";
  const hasBothStates = event.oldValues !== null && event.newValues !== null;
  const shown = differences.filter((entry) => {
    if (filter === "metadata") return entry.metadata;
    if (filter === "all") return !entry.metadata;
    return !entry.metadata && entry.type === filter;
  });
  const labels = {
    ADDED: "Agregado",
    REMOVED: "Eliminado",
    MODIFIED: "Modificado",
    UNCHANGED: "Sin cambios",
  };
  const labelPath = (path) =>
    path.replace(/\["([^"]+)"\]/g, (_, id) => `[${itemNames[id] ?? id}]`);
  return (
    <section className="audit-history__card">
      <div className="audit-history__section-header">
        <div>
          <h2>Comparador de Cambios</h2>
          <p>
            Evento #{event.id} · {describeNavigationAction(event.action).label}
          </p>
        </div>
      </div>
      <div className="audit-history__comparison-states">
        {[
          ["Estado anterior", event.oldValues],
          ["Estado posterior", event.newValues],
        ].map(([label, value]) => (
          <details key={label} open>
            <summary>{label}</summary>
            {value === null ? (
              <p>{label} no disponible.</p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onCopy(label, JSON.stringify(value, null, 2))}
                >
                  Copiar JSON
                </button>
                <JsonTree key={`${event.id}-${label}`} value={value} />
              </>
            )}
          </details>
        ))}
      </div>
      {isModification && hasBothStates ? (
        <p>
          <strong>Cambios funcionales observables: {functional.length}.</strong>{" "}
          Cambios de metadatos: {metadata.length}.
          {reordered > 0 && ` Cambios de posición: ${reordered}.`}
        </p>
      ) : (
        <p>
          La comparación muestra los valores registrados; no permite afirmar
          cambios funcionales para este evento.
        </p>
      )}
      {!changed.length && !issues.length && (
        <p>No se detectaron diferencias en los valores auditados.</p>
      )}
      {issues.length > 0 && (
        <div className="audit-history__warning" role="alert">
          <strong>
            Identidades ambiguas: la comparación puede estar incompleta.
          </strong>
          <ul>
            {issues.map((issue, index) => (
              <li key={`${issue}-${index}`}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
      <label className="audit-history__field">
        Filtrar diferencias
        <select
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
            setVisibleCount(100);
          }}
        >
          <option value="all">Todos (sin metadatos)</option>
          <option value="MODIFIED">Modificados</option>
          <option value="ADDED">Agregados</option>
          <option value="REMOVED">Eliminados</option>
          <option value="UNCHANGED">Sin cambios</option>
          <option value="metadata">Metadatos</option>
        </select>
      </label>
      <div className="audit-history__diff-list">
        {shown.slice(0, visibleCount).map((entry, index) => (
          <article
            className={`audit-history__diff--${entry.type.toLowerCase()}`}
            key={`${entry.path}-${index}`}
          >
            <strong>{labelPath(entry.path)}</strong>
            <span>
              {labels[entry.type]}
              {entry.metadata ? " · Metadato" : ""}
            </span>
            <div>
              <b>Anterior:</b>{" "}
              <code>
                {entry.oldPresent ? text(entry.oldValue) : "(ausente)"}
              </code>{" "}
              {entry.oldPresent && (
                <button
                  type="button"
                  onClick={() => onCopy(entry.path, text(entry.oldValue))}
                >
                  Copiar
                </button>
              )}
            </div>
            {shown.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => count + 100)}
              >
                Mostrar más diferencias
              </button>
            )}
            <div>
              <b>Posterior:</b>{" "}
              <code>
                {entry.newPresent ? text(entry.newValue) : "(ausente)"}
              </code>{" "}
              {entry.newPresent && (
                <button
                  type="button"
                  onClick={() => onCopy(entry.path, text(entry.newValue))}
                >
                  Copiar
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!shown.length && <p>No hay campos para el filtro seleccionado.</p>}
    </section>
  );
}
