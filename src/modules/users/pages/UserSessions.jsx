import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Ban, BrushCleaning, Send } from "lucide-react";
import { catalogServices } from "../../administration/services/catalogServices";
import { useAuthStore } from "../../../services/auth/authStore";
import ApplicationSelect from "../../../shared/components/ApplicationSelect";
import CatalogModal from "../../../shared/components/CatalogModal";
import CatalogTable from "../../../shared/components/CatalogTable";
import ConfirmFormModal from "../../../shared/components/ConfirmFormModal";
import DateRangeFilter from "../../../shared/components/DateRangeFilter";
import DateRangePresets from "../../../shared/components/DateRangePresets";
import PageTabs from "../../../shared/components/PageTabs";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import { getCatalogPermissions } from "../../../shared/utils/iamPermissions";
import { filterOptionsByApplication } from "../../../shared/utils/filterOptionsByApplication";
import { validateDateRange } from "../../../shared/utils/dateRange";
import { getSessionRevokeDisabledReason, sessionServices } from "../services/sessionServices";

const TABS = [
  { id: "all", label: "Todas las Sesiones" },
  { id: "active", label: "Sesiones Activas" },
  { id: "mine", label: "Mis Sesiones" },
  { id: "stats", label: "Estadísticas" },
];

const LOADERS = {
  all: sessionServices.getAll,
  active: sessionServices.getActive,
  mine: sessionServices.getMine,
  stats: sessionServices.getStats,
};

const ALL_APPLICATIONS = "__all__";

function SessionPanel({
  tab, profile, authenticated, permissions, applications, applicationsLoading, applicationsError,
}) {
  const allowed = authenticated && (tab === "mine" || permissions.read);
  const [data, setData] = useState(tab === "stats" ? null : []);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revokeError, setRevokeError] = useState("");
  const [viewRecord, setViewRecord] = useState(null);
  const [revokeRecord, setRevokeRecord] = useState(null);
  const [dates, setDates] = useState({ startDate: "", endDate: "" });
  const [appliedDates, setAppliedDates] = useState(null);
  const [applicationId, setApplicationId] = useState("");
  const dateError = validateDateRange(dates);
  const hasResults = appliedDates !== null && Boolean(applicationId);
  const visibleData = useMemo(() => {
    if (tab === "stats") return [];
    if (applicationId === ALL_APPLICATIONS) return data;
    return filterOptionsByApplication(data, applicationId);
  }, [applicationId, data, tab]);
  const requestId = useRef(0);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;

  const load = async (requestedDates) => {
    if (!allowed || !applicationId || validateDateRange(requestedDates)) return false;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await LOADERS[tab](requestedDates);
      if (currentRequest !== requestId.current) return false;
      setData(result);
      setAppliedDates(requestedDates);
      return true;
    } catch (requestError) {
      if (currentRequest !== requestId.current) return false;
      setError(requestError.message);
      return false;
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(() => () => { requestId.current += 1; }, []);

  const resetResults = () => {
    requestId.current += 1;
    setLoading(false);
    setAppliedDates(null);
    setData(tab === "stats" ? null : []);
    setError("");
  };

  const refresh = async () => {
    if (appliedDates && await load(appliedDates)) {
      snackbarRef.current.info("Tabla actualizada", "Los datos se cargaron correctamente.");
    }
  };

  const confirmRevoke = async (event) => {
    event.preventDefault();
    const reason = getSessionRevokeDisabledReason(revokeRecord, profile?.sessionId);
    if (!permissions.status || reason) {
      setRevokeError(reason || "No tienes permiso para revocar sesiones.");
      return;
    }
    setSaving(true);
    setRevokeError("");
    try {
      await sessionServices.revoke(revokeRecord.id);
      setRevokeRecord(null);
      snackbarRef.current.success("Sesión revocada", "Se revocaron la sesión y sus tokens de renovación.");
      if (appliedDates) await load(appliedDates);
    } catch (requestError) {
      setRevokeError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  if (!allowed) {
    return (
      <div className="catalog-error" role="alert">
        {authenticated ? "No tienes permiso para consultar estas sesiones." : "Inicia sesión para consultar sesiones."}
      </div>
    );
  }

  const controls = (
    <>
      <form
        className={`catalog-toolbar catalog-controls-panel__filters ${applicationId ? "catalog-controls-panel__filters--ready" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          if (!dateError) load({ ...dates });
        }}
      >
        <ApplicationSelect
          applications={applications}
          value={applicationId}
          loading={applicationsLoading}
          allValue={ALL_APPLICATIONS}
          onChange={(event) => {
            const nextId = event.target.value;
            setApplicationId(nextId);
            if (!nextId) resetResults();
          }}
        />
        {applicationId && (
          <>
            <DateRangeFilter {...dates} onChange={setDates} error={dateError} />
            <DateRangePresets
              disabled={loading}
              onSelect={(range) => {
                setDates(range);
                load(range);
              }}
            />
            <div className="catalog-toolbar__actions">
              <button
                type="button"
                className="catalog-refresh catalog-controls-panel__clear tooltip catalog-icon-action"
                data-tooltip="Limpiar filtros"
                aria-label="Limpiar filtros"
                onClick={() => {
                  setDates({ startDate: "", endDate: "" });
                  setApplicationId(ALL_APPLICATIONS);
                  resetResults();
                }}
              >
                <BrushCleaning size={16} aria-hidden="true" />
              </button>
              <button
                type="submit"
                className="catalog-refresh catalog-controls-panel__send tooltip catalog-icon-action"
                data-tooltip="Enviar"
                aria-label="Enviar consulta"
                disabled={loading || Boolean(dateError)}
              >
                <Send size={16} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </form>
      {applicationsError && <div className="catalog-error" role="alert">{applicationsError}</div>}
    </>
  );

  return (
    <div className="catalog-page">
      {error && <div className="catalog-error" role="alert">{error}</div>}
      {tab === "stats" ? (
        <>
          <div className="catalog-controls-panel">
            {controls}
            {hasResults && (
              <div className="catalog-toolbar catalog-controls-panel__stats">
                <button type="button" className="catalog-secondary" onClick={refresh} disabled={loading}>
                  Actualizar
                </button>
              </div>
            )}
          </div>
          {loading && !hasResults && <div role="status">Cargando estadísticas...</div>}
          {hasResults && (
            <section aria-label="Estadísticas de sesiones">
              <p>Estadísticas globales de todas las aplicaciones.</p>
              {loading && <div role="status">Cargando estadísticas...</div>}
              {data && (
                <div className="session-stats">
                  {[["total", "Total"], ["active", "Activas"], ["inactive", "Inactivas"]].map(([key, label]) => (
                    <div className="catalog-view-field" key={key}>
                      <span className="catalog-view-label">{label}</span>
                      <div className="catalog-view-value">{data[key]}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      ) : (
        <CatalogTable
          catalogType="sessions"
          data={visibleData}
          loading={loading}
          controlsBefore={controls}
          showResults={hasResults}
          toolbarClassName="catalog-toolbar--session-grid"
          onRefresh={refresh}
          onView={setViewRecord}
          canEdit={false}
          canStatus={false}
          rowActions={permissions.status ? [{
            label: "Revocar",
            icon: Ban,
            className: "catalog-action--delete",
            isVisible: (record) => record.active === true,
            disabledReason: (record) => getSessionRevokeDisabledReason(record, profile?.sessionId),
            onClick: (record) => {
              setRevokeError("");
              setRevokeRecord(record);
            },
          }] : []}
        />
      )}
      {loading && !hasResults && tab !== "stats" && <div role="status">Cargando sesiones...</div>}

      {viewRecord && (
        <CatalogModal
          isOpen
          mode="view"
          catalogType="sessions"
          record={viewRecord}
          getById={permissions.read ? sessionServices.getById : undefined}
          resolveIdentifiers={false}
          onClose={() => setViewRecord(null)}
        />
      )}

      {revokeRecord && (
        <ConfirmFormModal
          title="Revocar Sesión"
          information={(
            <div className="catalog-confirm-information">
              <div><strong>ID de la Sesión:</strong> {revokeRecord.id}</div>
              <div><strong>ID del Usuario:</strong> {revokeRecord.user_id ?? "—"}</div>
            </div>
          )}
          warning="Se revocarán la sesión y sus tokens de renovación."
          saving={saving}
          onClose={() => setRevokeRecord(null)}
          onSubmit={confirmRevoke}
          canSubmit
          error={revokeError}
          submitLabel="Confirmar revocación"
          submittingLabel="Revocando..."
          submitClassName="catalog-danger"
        />
      )}
    </div>
  );
}

export default function UserSessionsPage() {
  const profile = useAuthStore((state) => state.user);
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const permissions = getCatalogPermissions(profile, "sessions", "app_aim");
  const [activeTab, setActiveTab] = useState(() => permissions.read ? "all" : "mine");
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(authenticated);
  const [applicationsError, setApplicationsError] = useState("");
  const idPrefix = useId();
  const selectedTab = TABS.find((tab) => tab.id === activeTab);

  useEffect(() => {
    if (!authenticated) return undefined;
    let active = true;
    setApplicationsLoading(true);
    setApplicationsError("");
    catalogServices.applications.getAll({ includeInactive: "true" })
      .then((result) => { if (active) setApplications(result); })
      .catch((error) => { if (active) setApplicationsError(`No se pudieron cargar las aplicaciones: ${error.message}`); })
      .finally(() => { if (active) setApplicationsLoading(false); });
    return () => { active = false; };
  }, [authenticated]);

  return (
    <PageContainer
      title="Sesiones de Usuario"
      tabs={<PageTabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} idPrefix={idPrefix} />}
    >
      <div
        id={`${idPrefix}-panel`}
        className="entity-page__panel"
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${selectedTab.id}`}
      >
        <SessionPanel
          key={activeTab}
          tab={activeTab}
          profile={profile}
          authenticated={authenticated}
          permissions={permissions}
          applications={applications}
          applicationsLoading={applicationsLoading}
          applicationsError={applicationsError}
        />
      </div>
    </PageContainer>
  );
}
