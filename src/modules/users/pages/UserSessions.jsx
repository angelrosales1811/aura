import { Ban, BrushCleaning, Send } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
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
import { validateDateRange } from "../../../shared/utils/dateRange";
import { getCatalogPermissions } from "../../../shared/utils/iamPermissions";
import { catalogServices } from "../../administration/services/catalogServices";
import { userOptionLabel } from "../components/UserSelector";
import {
  getSessionRevokeDisabledReason,
  sessionServices,
} from "../services/sessionServices";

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
const ALL_USERS = "__all__";

function SessionPanel({
  tab,
  profile,
  authenticated,
  permissions,
  applications,
  applicationsLoading,
  applicationsError,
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
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [applicationId, setApplicationId] = useState("");
  const [userId, setUserId] = useState("");
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [usersRetry, setUsersRetry] = useState(0);
  const canReadUsers = getCatalogPermissions(profile, "users", "app_aim").read;
  const dateError = validateDateRange(dates);
  const hasResults = appliedFilters !== null;
  const requestId = useRef(0);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;

  const load = async (requestedFilters) => {
    if (!allowed || validateDateRange(requestedFilters)) return false;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await LOADERS[tab](requestedFilters);
      if (currentRequest !== requestId.current) return false;
      setData(result);
      setAppliedFilters(requestedFilters);
      return true;
    } catch (requestError) {
      if (currentRequest !== requestId.current) return false;
      setError(requestError.message);
      return false;
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(
    () => () => {
      requestId.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (!allowed || !applicationId || tab === "mine" || !canReadUsers)
      return undefined;
    let active = true;
    const controller = new AbortController();
    setUsersLoading(true);
    setUsersError("");
    catalogServices.users
      .getAll(
        {},
        { signal: controller.signal, strict: true, showGlobalLoading: false },
      )
      .then((records) => {
        if (records.some((user) => !user?.id)) {
          throw new Error("La lista contiene usuarios sin identificador.");
        }
        if (active) setUsers(records);
      })
      .catch((requestError) => {
        if (active) {
          setUsers([]);
          setUsersError(
            `No se pudieron cargar los usuarios: ${requestError.message}`,
          );
        }
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [allowed, applicationId, canReadUsers, tab, usersRetry]);

  const resetResults = () => {
    requestId.current += 1;
    setLoading(false);
    setAppliedFilters(null);
    setData(tab === "stats" ? null : []);
    setError("");
  };

  const refresh = async () => {
    if (appliedFilters && (await load(appliedFilters))) {
      snackbarRef.current.info(
        "Tabla actualizada",
        "Los datos se cargaron correctamente.",
      );
    }
  };

  const confirmRevoke = async (event) => {
    event.preventDefault();
    const reason = getSessionRevokeDisabledReason(
      revokeRecord,
      profile?.sessionId,
    );
    if (!permissions.status || reason) {
      setRevokeError(reason || "No tienes permiso para revocar sesiones.");
      return;
    }
    setSaving(true);
    setRevokeError("");
    try {
      await sessionServices.revoke(revokeRecord.id);
      setRevokeRecord(null);
      snackbarRef.current.success(
        "Sesión revocada",
        "Se revocaron la sesión y sus tokens de renovación.",
      );
      if (appliedFilters) await load(appliedFilters);
    } catch (requestError) {
      setRevokeError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  if (!allowed) {
    return (
      <div className="catalog-error" role="alert">
        {authenticated
          ? "No tienes permiso para consultar estas sesiones."
          : "Inicia sesión para consultar sesiones."}
      </div>
    );
  }

  const makeFilters = (requestedDates) => ({
    ...requestedDates,
    ...(applicationId !== ALL_APPLICATIONS && applicationId
      ? { application_id: applicationId }
      : {}),
    ...(userId !== ALL_USERS && userId ? { user_id: userId } : {}),
  });

  const controls = (
    <>
      <form
        className={`catalog-toolbar catalog-controls-panel__filters session-filters ${userId ? "catalog-controls-panel__filters--ready session-filters--ready" : applicationId ? "session-filters--user" : ""}`}
        onSubmit={(event) => {
          event.preventDefault();
          if (!dateError && applicationId && userId) load(makeFilters(dates));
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
            setUserId("");
            setDates({ startDate: "", endDate: "" });
            resetResults();
          }}
        />
        {applicationId && (
          <label className="catalog-toolbar__control session-filters__user">
            <span>Usuario</span>
            <select
              className="catalog-toolbar__field"
              value={userId}
              onChange={(event) => {
                setUserId(event.target.value);
                resetResults();
              }}
            >
              <option value="">Seleccione un usuario...</option>
              <option value={ALL_USERS}>TODOS</option>
              {tab === "mine"
                ? profile?.id && (
                    <option value={profile.id}>
                      {userOptionLabel(profile)}
                    </option>
                  )
                : canReadUsers &&
                  users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {userOptionLabel(user)}
                    </option>
                  ))}
            </select>
          </label>
        )}
        {userId && applicationId && (
          <>
            <DateRangeFilter {...dates} onChange={setDates} error={dateError} />
            <DateRangePresets
              disabled={loading}
              excludedDays={[30]}
              onSelect={(range) => {
                setDates(range);
                load(makeFilters(range));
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
                  setApplicationId("");
                  setUserId("");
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
      {applicationsError && (
        <div className="catalog-error" role="alert">
          {applicationsError}
        </div>
      )}
      {applicationId && tab !== "mine" && usersLoading && (
        <div role="status">Cargando usuarios...</div>
      )}
      {applicationId && tab !== "mine" && usersError && (
        <div className="catalog-error" role="alert">
          {usersError}{" "}
          <button
            type="button"
            onClick={() => setUsersRetry((value) => value + 1)}
          >
            Reintentar
          </button>
        </div>
      )}
      {applicationId && tab !== "mine" && !canReadUsers && (
        <div className="catalog-error" role="status">
          No tienes permiso para consultar el catálogo de usuarios. Puedes
          consultar todos los usuarios.
        </div>
      )}
    </>
  );

  return (
    <div className="catalog-page">
      {error && (
        <div className="catalog-error" role="alert">
          {error}
        </div>
      )}
      {tab === "stats" ? (
        <>
          <div className="catalog-controls-panel">
            {controls}
            {/* {hasResults && (
              <div className="catalog-toolbar catalog-controls-panel__stats">
                <button
                  type="button"
                  className="catalog-secondary"
                  onClick={refresh}
                  disabled={loading}
                >
                  Actualizar
                </button>
              </div>
            )} */}
          </div>
          {loading && !hasResults && (
            <div role="status">Cargando estadísticas...</div>
          )}
          {hasResults && (
            <section aria-label="Estadísticas de sesiones">
              {loading && <div role="status">Cargando estadísticas...</div>}
              {data && (
                <div className="session-stats">
                  {[
                    ["total", "Total"],
                    ["active", "Activas"],
                    ["inactive", "Inactivas"],
                  ].map(([key, label]) => (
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
          data={data}
          loading={loading}
          controlsBefore={controls}
          showResults={hasResults}
          toolbarClassName="catalog-toolbar--session-grid"
          onRefresh={refresh}
          onView={setViewRecord}
          canEdit={false}
          canStatus={false}
          rowActions={
            permissions.status
              ? [
                  {
                    label: "Revocar",
                    icon: Ban,
                    className: "catalog-action--delete",
                    isVisible: (record) => record.active === true,
                    disabledReason: (record) =>
                      getSessionRevokeDisabledReason(
                        record,
                        profile?.sessionId,
                      ),
                    onClick: (record) => {
                      setRevokeError("");
                      setRevokeRecord(record);
                    },
                  },
                ]
              : []
          }
        />
      )}
      {loading && !hasResults && tab !== "stats" && (
        <div role="status">Cargando sesiones...</div>
      )}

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
          information={
            <div className="catalog-confirm-information">
              <div>
                <strong>ID de la Sesión:</strong> {revokeRecord.id}
              </div>
              <div>
                <strong>ID del Usuario:</strong> {revokeRecord.user_id ?? "—"}
              </div>
            </div>
          }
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
  const [activeTab, setActiveTab] = useState(() =>
    permissions.read ? "all" : "mine",
  );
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
    catalogServices.applications
      .getAll({ includeInactive: "true" })
      .then((result) => {
        if (active) setApplications(result);
      })
      .catch((error) => {
        if (active)
          setApplicationsError(
            `No se pudieron cargar las aplicaciones: ${error.message}`,
          );
      })
      .finally(() => {
        if (active) setApplicationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authenticated]);

  return (
    <PageContainer
      title="Sesiones de Usuario"
      tabs={
        <PageTabs
          tabs={TABS}
          activeTab={activeTab}
          onChange={setActiveTab}
          idPrefix={idPrefix}
        />
      }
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
