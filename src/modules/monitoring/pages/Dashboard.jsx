import {
  Activity,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Info,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  todayUtcMinus6,
  toUtcDayRange,
  validateDateRange,
} from "../../../shared/utils/dateRange";
import {
  issueEntityKey,
  loadIssueEntityNames,
  loadMonitoringDashboard,
} from "../services/monitoringService";
import "./Dashboard.css";

function initialFilters() {
  const today = todayUtcMinus6();
  return { startDate: today, endDate: today, explore: "all", severity: "all" };
}

function formatDay(value) {
  return value.split("-").reverse().join("/");
}

export function dashboardPeriodLabel({ startDate, endDate }, now = new Date()) {
  const today = todayUtcMinus6(now);
  return startDate === today && endDate === today
    ? "Datos de HOY"
    : `Datos de: ${formatDay(startDate)} al ${formatDay(endDate)}`;
}

export function dashboardUpdatedLabel(value) {
  const date = new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const parts = Object.fromEntries(
    date.map(({ type, value: part }) => [type, part]),
  );
  return `Actualizado al día ${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute} CDMX`;
}
const NUMBER_FORMAT = new Intl.NumberFormat("es-MX");
const CATEGORY_LABELS = {
  NAVIGATION: "Navegación",
  RBAC: "Roles y permisos",
  COVERAGE: "Asignación de roles",
};
const SEVERITY_LABELS = {
  CRITICAL: "Crítico",
  WARNING: "Advertencia",
  INFO: "Informativo",
};
const STATUS_LABELS = {
  OPEN: "Pendiente",
  CLOSED: "Cerrado",
  RESOLVED: "Resuelto",
};
const ENTITY_LABELS = {
  MENU: "Menú",
  MENU_ITEM: "Elemento de menú",
  MODULE: "Módulo",
  ROLE: "Rol",
  USER: "Usuario",
  RESOURCE: "Recurso",
  PERMISSION: "Permiso",
  APPLICATION: "Aplicación",
};
const ISSUE_GROUPS = [
  ["APPLICATION", "Aplicaciones"],
  ["ROLE", "Roles"],
  ["MODULE", "Módulos"],
  ["RESOURCE", "Recursos"],
  ["PERMISSION", "Permisos"],
  ["MENU", "Menús"],
  ["MENU_ITEM", "Elementos de menú"],
  ["USER", "Usuarios"],
];

function count(value) {
  return NUMBER_FORMAT.format(Number.isFinite(value) ? value : 0);
}

function dashboardError(error) {
  if (error?.status === 401)
    return "La sesión no es válida o expiró. Vuelve a iniciar sesión.";
  if (error?.status === 403)
    return "No tienes autorización para consultar el monitoreo.";
  if (error?.message?.startsWith("La respuesta"))
    return "La información recibida está incompleta o tiene un formato inesperado. Inténtalo de nuevo más tarde.";
  return "No pudimos cargar los datos. Revisa tu conexión e inténtalo de nuevo.";
}

function HelpTooltip({ label, children }) {
  return (
    <button
      type="button"
      className="dashboard__help tooltip"
      data-tooltip={children}
      data-tooltip-focus="always"
      aria-label={`Ayuda sobre ${label}: ${children}`}
      onClick={(event) => event.currentTarget.focus()}
    >
      <Info size={15} aria-hidden="true" />
    </button>
  );
}

function DashboardCard({ className = "", children }) {
  return (
    <section className={`dashboard__card ${className}`}>{children}</section>
  );
}

function SectionHeading({ title, description, badge, help }) {
  return (
    <div className="dashboard__section-heading">
      <div>
        <div className="dashboard__heading-title">
          <h2>{title}</h2>
          <HelpTooltip label={title}>{help}</HelpTooltip>
        </div>
        {description && <p>{description}</p>}
      </div>
      {badge && <span className="dashboard__badge">{badge}</span>}
    </div>
  );
}

function EmptyState({ children }) {
  return <p className="dashboard__empty">{children}</p>;
}

export function DashboardFilters({
  filters,
  onChange,
  onApply,
  onReset,
  dateError,
  loading,
  appliedDates,
  updatedAt,
}) {
  const isToday =
    appliedDates.startDate === todayUtcMinus6() &&
    appliedDates.endDate === todayUtcMinus6();
  return (
    <form className="dashboard__card dashboard__filters" onSubmit={onApply}>
      <label className="dashboard__field">
        Desde
        <input
          type="date"
          max={todayUtcMinus6()}
          required
          value={filters.startDate}
          onChange={(event) => onChange("startDate", event.target.value)}
        />
      </label>
      <label className="dashboard__field">
        Hasta
        <input
          type="date"
          max={todayUtcMinus6()}
          required
          value={filters.endDate}
          onChange={(event) => onChange("endDate", event.target.value)}
        />
      </label>
      <label className="dashboard__field">
        Explorar
        <select
          value={filters.explore}
          onChange={(event) => onChange("explore", event.target.value)}
        >
          <option value="all">Todo el panel</option>
          <option value="endpoints">Consultas al sistema</option>
          <option value="users">Usuarios</option>
          <option value="applications">Aplicaciones</option>
        </select>
      </label>
      <label className="dashboard__field">
        Tipo de situación
        <select
          value={filters.severity}
          onChange={(event) => onChange("severity", event.target.value)}
        >
          <option value="all">Todos los tipos</option>
          <option value="CRITICAL">Críticos</option>
          <option value="WARNING">Advertencias</option>
          <option value="INFO">Informativos</option>
        </select>
      </label>
      <div className="dashboard__filter-actions">
        <button
          className="dashboard__icon-button dashboard__filter-send tooltip"
          type="submit"
          disabled={loading}
          data-tooltip="Enviar"
          aria-label="Enviar consulta"
        >
          <Send size={16} aria-hidden="true" />
        </button>
        <button
          className="dashboard__button dashboard__filter-info tooltip"
          type="button"
          onClick={onReset}
          disabled={loading}
          data-tooltip="Restablecer"
          aria-label="Restablecer filtros"
        >
          <RotateCcw size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="dashboard__filter-period">
        <div className="dashboard__filter-period-label">
          <span>Período consultado</span>
          <HelpTooltip label="filtros">
            Elige un periodo y pulsa Enviar. La sección y el tipo de situación
            se filtran al momento; las fechas no cambian la revisión.
          </HelpTooltip>
        </div>
        <div
          className={`dashboard__filter-note ${
            isToday
              ? "dashboard__filter-note--today"
              : "dashboard__filter-note--historical"
          }`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="dashboard__filter-note-icon">
            {isToday ? (
              <Activity size={17} aria-hidden="true" />
            ) : (
              <CalendarDays size={17} aria-hidden="true" />
            )}
          </span>

          <div className="dashboard__filter-note-content">
            <strong className="dashboard__filter-note-value">
              {dashboardPeriodLabel(appliedDates)}
            </strong>
          </div>

          {isToday && (
            <span className="dashboard__filter-note-indicator">
              <span className="dashboard__filter-note-dot" />
              HOY
            </span>
          )}
        </div>
      </div>
      {dateError && (
        <p className="dashboard__validation" role="alert">
          {dateError}
        </p>
      )}
      {updatedAt && (
        <p className="dashboard__updated">{dashboardUpdatedLabel(updatedAt)}</p>
      )}
    </form>
  );
}

export function MetricCard({ label, value, hint, tone, icon: Icon, help }) {
  return (
    <DashboardCard className="dashboard__metric">
      <div className="dashboard__metric-label">
        <span>{label}</span>
        <HelpTooltip label={label}>{help}</HelpTooltip>
        <Icon className="dashboard__metric-icon" size={18} aria-hidden="true" />
      </div>
      <strong
        className={
          tone
            ? `dashboard__metric-value dashboard__metric-value--${tone}`
            : "dashboard__metric-value"
        }
      >
        {count(value)}
      </strong>
      <span className="dashboard__metric-hint">{hint}</span>
    </DashboardCard>
  );
}

function SeverityDonut({ label, value, total, color, help }) {
  const percentage = total > 0 ? Math.min((value / total) * 100, 100) : 0;
  return (
    <div className="dashboard__donut-item">
      <div
        className="dashboard__donut"
        style={{
          "--dashboard-donut-color": color,
          "--dashboard-donut-percentage": `${percentage}%`,
        }}
        role="img"
        aria-label={`${label}: ${count(value)} de ${count(total)}`}
      >
        <div className="dashboard__donut-inner">
          <strong>{count(value)}</strong>
          <span>{percentage.toFixed(1)}%</span>
        </div>
      </div>
      <span className="dashboard__donut-label">
        {label} <HelpTooltip label={label}>{help}</HelpTooltip>
      </span>
    </div>
  );
}

export function DiagnosticSummary({ summary }) {
  const issueCount = summary.critical + summary.warnings + summary.info;
  const categoryTotal = summary.categories.reduce(
    (total, item) => total + item.total,
    0,
  );
  const categoryColors = {
    NAVIGATION: "#5d84e2",
    RBAC: "#70cbe8",
    COVERAGE: "#81d7b9",
  };
  return (
    <div className="dashboard__diagnostics-grid">
      <DashboardCard>
        <SectionHeading
          title="Resultado de la revisión"
          description="Así se distribuyen las situaciones detectadas"
          badge={`${count(summary.evaluatedChecks)} revisiones`}
          help="Las advertencias y los avisos se comparan con el total de situaciones. Las revisiones sin problemas se comparan con el total de revisiones realizadas."
        />
        <div className="dashboard__donuts">
          <SeverityDonut
            label="Advertencias"
            value={summary.warnings}
            total={issueCount}
            color="#d4a24c"
            help={`${count(summary.warnings)} de ${count(issueCount)} situaciones son advertencias que conviene revisar.`}
          />
          <SeverityDonut
            label="Avisos"
            value={summary.info}
            total={issueCount}
            color="#70cbe8"
            help={`${count(summary.info)} de ${count(issueCount)} situaciones son avisos informativos.`}
          />
          <SeverityDonut
            label="Sin problemas"
            value={summary.healthy}
            total={summary.evaluatedChecks}
            color="#2fb38a"
            help={`${count(summary.healthy)} de ${count(summary.evaluatedChecks)} revisiones no encontraron problemas. No se suman a las situaciones detectadas.`}
          />
        </div>
        <div className="dashboard__summary-note">
          <span>
            <CircleAlert size={15} aria-hidden="true" /> Situaciones críticas:{" "}
            {count(summary.critical)}
          </span>
          <span>
            Evaluado: {summary.lastEvaluation || "Sin fecha disponible"}
          </span>
        </div>
        <p className="dashboard__footnote">
          Las revisiones sin problemas no se suman a las situaciones detectadas.
        </p>
      </DashboardCard>

      <DashboardCard>
        <SectionHeading
          title="¿Dónde hay situaciones por revisar?"
          description="Reparto de situaciones por área"
          badge={count(categoryTotal)}
          help="La barra muestra qué parte de las situaciones corresponde a cada área. Los colores representan navegación, roles y permisos, y asignación de roles."
        />
        {categoryTotal > 0 ? (
          <>
            <div
              className="dashboard__category-bar"
              role="img"
              aria-label={`Distribución por área: ${summary.categories.map((item) => `${CATEGORY_LABELS[item.category] || "Otra área"}: ${count(item.total)}`).join(", ")}`}
            >
              {summary.categories.map((item) => (
                <span
                  key={item.category}
                  style={{
                    width: `${(item.total / categoryTotal) * 100}%`,
                    backgroundColor:
                      categoryColors[item.category] || "var(--brand-400)",
                  }}
                />
              ))}
            </div>
            <div className="dashboard__legend">
              {summary.categories.map((item) => (
                <span key={item.category}>
                  <i
                    style={{
                      backgroundColor:
                        categoryColors[item.category] || "var(--brand-400)",
                    }}
                  />
                  {CATEGORY_LABELS[item.category] || "Otra área"}:{" "}
                  {count(item.total)}
                  <HelpTooltip
                    label={CATEGORY_LABELS[item.category] || "otra área"}
                  >
                    {`${count(item.total)} de ${count(categoryTotal)} situaciones corresponden a ${CATEGORY_LABELS[item.category] || "otra área"}.`}
                  </HelpTooltip>
                </span>
              ))}
            </div>
          </>
        ) : (
          <EmptyState>No se encontraron situaciones por área.</EmptyState>
        )}
        <p className="dashboard__evaluation-time">
          {summary.lastEvaluation
            ? `Última evaluación: ${summary.lastEvaluation}`
            : "Fecha de evaluación no disponible"}
        </p>
      </DashboardCard>
    </div>
  );
}

export function EndpointRanking({ items }) {
  const maximum = Math.max(...items.map((item) => item.hits), 0);
  if (items.length === 0)
    return (
      <EmptyState>
        No hay consultas al sistema en el periodo elegido.
      </EmptyState>
    );

  return (
    <div className="dashboard__bars">
      {items.map((item, index) => (
        <div
          className="dashboard__bar-row"
          key={`${item.entityType}-${item.entityName}-${index}`}
        >
          <div className="dashboard__bar-label">
            <strong title={item.entityName}>{item.entityName}</strong>
            <small>
              Última actividad: {item.lastAccess || "No disponible"}
            </small>
          </div>
          <div className="dashboard__bar-track" aria-hidden="true">
            <span
              style={{
                width: `${maximum > 0 ? (item.hits / maximum) * 100 : 0}%`,
              }}
            />
          </div>
          <div className="dashboard__bar-total">
            <b>{count(item.hits)}</b>
            <HelpTooltip label={`consultas a ${item.entityName}`}>
              {`Esta ruta recibió ${count(item.hits)} consultas exitosas. La barra la compara con la ruta más consultada de la lista.`}
            </HelpTooltip>
          </div>
        </div>
      ))}
    </div>
  );
}

function UserRanking({ items }) {
  if (items.length === 0)
    return (
      <EmptyState>
        No hay usuarios con actividad para el periodo seleccionado.
      </EmptyState>
    );
  return (
    <ol className="dashboard__ranking">
      {items.map((item, index) => (
        <li className="dashboard__ranking-item" key={item.userId}>
          <span className="dashboard__rank">#{item.rank || index + 1}</span>
          <span
            className="dashboard__ranking-name"
            title={item.user_email || item.email}
          >
            {item.user_email || item.email}
            <small>
              Última actividad: {item.lastAccess || "No disponible"}
            </small>
          </span>
          <strong>
            {count(item.sessions)} <small>sesiones</small>
          </strong>
          <HelpTooltip label={`actividad de ${item.user_email || item.email}`}>
            {`Este usuario registró ${count(item.sessions)} sesiones en el periodo consultado.`}
          </HelpTooltip>
        </li>
      ))}
    </ol>
  );
}

export function ApplicationRanking({ items }) {
  if (items.length === 0)
    return (
      <EmptyState>
        No hay actividad de aplicaciones para el periodo seleccionado.
      </EmptyState>
    );
  return (
    <ol className="dashboard__ranking">
      {items.map((item, index) => (
        <li className="dashboard__ranking-item" key={item.applicationId}>
          <span className="dashboard__rank">#{index + 1}</span>
          <span className="dashboard__ranking-name" title={item.name}>
            {item.name}
            <small>
              {item.code} · Última actividad:{" "}
              {item.lastAccess || "No disponible"}
            </small>
          </span>
          <strong>
            {count(item.hits)} <small>consultas</small>
          </strong>
          <HelpTooltip label={`actividad de ${item.name}`}>
            {`Esta aplicación registró ${count(item.hits)} consultas al sistema en el periodo consultado.`}
          </HelpTooltip>
        </li>
      ))}
    </ol>
  );
}

export function IssueList({
  items,
  severity,
  names = {},
  namesLoading = false,
}) {
  const filteredItems =
    severity === "all"
      ? items
      : items.filter((item) => item.severity === severity);
  if (filteredItems.length === 0) {
    return (
      <EmptyState>
        No hay situaciones de este tipo en la lista cargada.
      </EmptyState>
    );
  }

  const groups = ISSUE_GROUPS.map(([type, label]) => ({
    label,
    items: filteredItems.filter((item) => item.entityType === type),
  }));
  const otherItems = filteredItems.filter(
    (item) => !ISSUE_GROUPS.some(([type]) => type === item.entityType),
  );
  if (otherItems.length)
    groups.push({ label: "Otros elementos", items: otherItems });

  return (
    <div className="dashboard__issue-groups">
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <section className="dashboard__issue-group" key={group.label}>
            <h3>
              {group.label} <span>({count(group.items.length)})</span>
            </h3>
            <div className="dashboard__issues">
              {group.items.map((item) => {
                const key = issueEntityKey(item);
                const result = names[key];
                const nameText = !key
                  ? "Nombre no disponible."
                  : namesLoading
                    ? "Consultando nombre..."
                    : result?.error
                      ? "No se pudo consultar el nombre. Revisa tus permisos o actualiza el panel."
                      : result?.name || "Nombre no disponible.";
                return (
                  <article className="dashboard__issue" key={item.id}>
                    <div className="dashboard__issue-heading">
                      <span
                        className={`dashboard__severity dashboard__severity--${item.severity?.toLowerCase()}`}
                      >
                        {SEVERITY_LABELS[item.severity] || "Tipo no reconocido"}
                      </span>
                      <span className="dashboard__issue-status">
                        {STATUS_LABELS[item.status] || "Estado no reconocido"}
                      </span>
                      <HelpTooltip label="situación detectada">
                        El tipo indica la importancia de la situación y el
                        estado indica si sigue pendiente. Abre los detalles para
                        saber qué se encontró y qué se recomienda hacer.
                      </HelpTooltip>
                    </div>
                    <h4>{item.description}</h4>
                    <p className="dashboard__issue-name">
                      <strong>Nombre:</strong> {nameText}
                    </p>
                    <p className="dashboard__issue-meta">
                      {CATEGORY_LABELS[item.category] || "Otra área"} ·{" "}
                      {ENTITY_LABELS[item.entityType] || "Otro elemento"}
                    </p>
                    <details className="dashboard__issue-details">
                      <summary>
                        Ver qué se encontró y qué hacer
                        <ChevronDown size={16} aria-hidden="true" />
                      </summary>
                      <div>
                        <p>
                          <strong>Qué se encontró:</strong>{" "}
                          {item.evidence || "Información no disponible."}
                        </p>
                        <p>
                          <strong>Qué puedes hacer:</strong>{" "}
                          {item.recommendation || "Información no disponible."}
                        </p>
                        {item.observedAt && (
                          <small>Detectado: {item.observedAt}</small>
                        )}
                      </div>
                    </details>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
    </div>
  );
}

export function DashboardFindings({ issues, severity, issueNames }) {
  return (
    <div className="dashboard__findings-wrap">
      <details className="dashboard__card dashboard__findings">
        <summary className="dashboard__findings-toggle">
          <span>
            <strong>Situaciones para revisar</strong>
            <small>Qué se encontró y qué puedes hacer al respecto</small>
          </span>
          <span className="dashboard__findings-count">
            {count(issues.total)} situaciones
            <ChevronDown size={19} aria-hidden="true" />
          </span>
        </summary>
        <div className="dashboard__findings-body">
          <p className="dashboard__findings-help">
            Se cargaron {count(issues.items.length)} de {count(issues.total)}{" "}
            situaciones. El filtro por tipo solo aplica a esta lista.
          </p>
          {issueNames.error && (
            <p className="dashboard__validation" role="alert">
              {issueNames.error}
            </p>
          )}
          {issues.items.length > 0 ? (
            <IssueList
              items={issues.items}
              severity={severity}
              names={issueNames.source === issues.items ? issueNames.names : {}}
              namesLoading={
                issueNames.source !== issues.items || issueNames.loading
              }
            />
          ) : (
            <EmptyState>
              No se encontraron situaciones para esta aplicación.
            </EmptyState>
          )}
        </div>
      </details>
      <div className="dashboard__findings-tooltip">
        <HelpTooltip label="situaciones para revisar">
          Aquí puedes consultar lo que encontró la revisión de la aplicación,
          junto con los detalles y las acciones sugeridas. La lista muestra como
          máximo 25 situaciones.
        </HelpTooltip>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedDates, setAppliedDates] = useState(() => ({
    startDate: filters.startDate,
    endDate: filters.endDate,
  }));
  const [dateError, setDateError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({
    data: null,
    loading: true,
    error: "",
    updatedAt: null,
  });
  const [issueNames, setIssueNames] = useState({
    source: null,
    names: {},
    loading: false,
    error: "",
  });
  const data = result.data;

  useEffect(() => {
    const controller = new AbortController();
    setResult((current) => ({ ...current, loading: true, error: "" }));
    loadMonitoringDashboard(toUtcDayRange(appliedDates), controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({
          data,
          loading: false,
          error: "",
          updatedAt: new Date(),
          period: appliedDates,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setResult((current) => ({
          ...current,
          loading: false,
          error: dashboardError(error),
        }));
      });
    return () => controller.abort();
  }, [appliedDates, refreshKey]);

  useEffect(() => {
    const items = data?.issues.items;
    if (!items) return undefined;
    const controller = new AbortController();
    setIssueNames({ source: items, names: {}, loading: true, error: "" });
    loadIssueEntityNames(items, controller.signal)
      .then((names) => {
        if (!controller.signal.aborted)
          setIssueNames({ source: items, names, loading: false, error: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setIssueNames({
            source: items,
            names: {},
            loading: false,
            error:
              "No se pudieron consultar los nombres. Actualiza el panel para reintentar.",
          });
      });
    return () => controller.abort();
  }, [data?.issues.items]);

  const handleChange = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }));
    if (name === "startDate" || name === "endDate") setDateError("");
  };

  const applyFilters = (event) => {
    event.preventDefault();
    const rangeError = validateDateRange(filters);
    if (rangeError || filters.endDate > todayUtcMinus6()) {
      setDateError(
        rangeError || "La fecha final no puede ser posterior al día actual.",
      );
      return;
    }
    setDateError("");
    setAppliedDates({ startDate: filters.startDate, endDate: filters.endDate });
  };

  const resetFilters = () => {
    const next = initialFilters();
    setFilters(next);
    setDateError("");
    setAppliedDates({ startDate: next.startDate, endDate: next.endDate });
  };

  const endpointHits = useMemo(
    () =>
      (data?.catalogs.items ?? []).reduce(
        (total, item) => total + item.hits,
        0,
      ),
    [data],
  );
  const applicationHits = useMemo(
    () =>
      (data?.applications.items ?? []).reduce(
        (total, item) => total + item.hits,
        0,
      ),
    [data],
  );
  const visibleEndpoints =
    filters.explore === "all" || filters.explore === "endpoints";
  const visibleUsers = filters.explore === "all" || filters.explore === "users";
  const visibleApplications =
    filters.explore === "all" || filters.explore === "applications";

  return (
    <section className="dashboard" aria-label="Panel de monitoreo">
      <header className="dashboard__header">
        <div>
          <span className="dashboard__eyebrow">AURA / INICIO</span>
          <h1>Panel general</h1>
          <p>Consulta la actividad y descubre qué necesita tu atención.</p>
        </div>
        <div className="dashboard__header-actions">
          <span className="dashboard__badge dashboard__badge--live">
            <span aria-hidden="true" /> Datos del sistema
          </span>
          <button
            className="dashboard__icon-button dashboard__filter-info tooltip"
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={result.loading}
            aria-label="Actualizar panel"
            data-tooltip="Actualizar panel"
          >
            <RefreshCw
              size={17}
              className={result.loading ? "is-spinning" : ""}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      <DashboardFilters
        filters={filters}
        onChange={handleChange}
        onApply={applyFilters}
        onReset={resetFilters}
        dateError={dateError}
        loading={result.loading}
        appliedDates={result.period ?? appliedDates}
        updatedAt={result.updatedAt}
      />

      {result.error && (
        <div className="dashboard__alert" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{result.error}</span>
          {!data && (
            <button
              type="button"
              onClick={() => setRefreshKey((current) => current + 1)}
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      {!data && result.loading ? (
        <div className="dashboard__loading" role="status" aria-live="polite">
          <RefreshCw size={22} className="is-spinning" aria-hidden="true" />
          Cargando datos de monitoreo…
        </div>
      ) : data ? (
        <>
          <section
            className="dashboard__metrics"
            aria-label="Indicadores principales"
          >
            <MetricCard
              label="Situaciones detectadas"
              value={data.summary.totalIssues}
              hint={`${count(data.summary.evaluatedChecks)} revisiones realizadas`}
              icon={ShieldCheck}
              help="Número de situaciones detectadas en la revisión de la aplicación. Incluye situaciones críticas, advertencias y avisos."
            />
            <MetricCard
              label="Advertencias"
              value={data.summary.warnings}
              hint={`${count(data.summary.critical)} situaciones críticas`}
              tone="warning"
              icon={AlertTriangle}
              help="Situaciones que conviene revisar para comprobar que la configuración sea la esperada."
            />
            <MetricCard
              label="Usuarios contabilizados"
              value={data.users.total}
              hint={`${count(data.users.items.length)} usuarios en la lista`}
              icon={UsersRound}
              help="Total de usuarios incluidos en la consulta del periodo. La lista muestra hasta tres, ordenados por sesiones."
            />
            <MetricCard
              label="Consultas de aplicaciones"
              value={applicationHits}
              hint={`Suma de ${count(data.applications.items.length)} aplicaciones de la lista`}
              icon={Activity}
              help="Suma de las consultas registradas para las aplicaciones que aparecen en la lista; no incluye necesariamente todas las aplicaciones."
            />
          </section>

          <DiagnosticSummary summary={data.summary} />

          <div
            className={`dashboard__activity-grid${visibleEndpoints && !(visibleUsers || visibleApplications) ? " dashboard__activity-grid--single" : ""}`}
          >
            {visibleEndpoints && (
              <DashboardCard>
                <SectionHeading
                  title="Consultas más frecuentes"
                  description="Rutas del sistema que recibieron más consultas exitosas"
                  badge={`${count(data.catalogs.items.length)} rutas`}
                  help="Cada barra representa las consultas exitosas de una ruta del sistema. La barra más larga corresponde a la ruta más consultada de la lista."
                />
                <EndpointRanking items={data.catalogs.items} />
                <p className="dashboard__footnote">
                  Se muestran hasta diez rutas. Las cifras corresponden al
                  periodo consultado.
                </p>
              </DashboardCard>
            )}
            {(visibleUsers || visibleApplications) && (
              <DashboardCard>
                {visibleUsers && (
                  <div className="dashboard__ranking-section">
                    <SectionHeading
                      title="Usuarios con más sesiones"
                      description="Personas ordenadas por la cantidad de sesiones"
                      badge={`${count(data.users.items.length)} personas`}
                      help="Muestra hasta tres usuarios ordenados por sus sesiones durante el periodo consultado."
                    />
                    <UserRanking items={data.users.items} />
                  </div>
                )}
                {visibleApplications && (
                  <div className="dashboard__ranking-section">
                    <SectionHeading
                      title="Aplicaciones más utilizadas"
                      description="Aplicaciones con más consultas al sistema"
                      badge={`${count(data.applications.items.length)} aplicaciones`}
                      help="Muestra hasta diez aplicaciones ordenadas por sus consultas al sistema durante el periodo consultado. No representa visitas a sus pantallas."
                    />
                    <ApplicationRanking items={data.applications.items} />
                  </div>
                )}
              </DashboardCard>
            )}
            {!visibleEndpoints && !(visibleUsers || visibleApplications) && (
              <EmptyState>Selecciona una sección para explorar.</EmptyState>
            )}
          </div>
          {endpointHits > 0 && (
            <p className="dashboard__footnote dashboard__activity-note">
              Total de consultas en las rutas mostradas: {count(endpointHits)}.
              No se suman a las consultas de aplicaciones porque podrían
              coincidir.
            </p>
          )}

          <DashboardFindings
            issues={data.issues}
            severity={filters.severity}
            issueNames={issueNames}
          />
          <footer className="dashboard__footer">
            <span>
              <CheckCircle2 size={14} aria-hidden="true" /> Revisión de la
              aplicación configurada
            </span>
            <span>
              {data.summary.lastEvaluation || "Sin fecha de evaluación"}
            </span>
          </footer>
        </>
      ) : null}
    </section>
  );
}
