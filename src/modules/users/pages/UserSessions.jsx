import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Ban } from "lucide-react";
import { useAuthStore } from "../../../services/auth/authStore";
import CatalogModal from "../../../shared/components/CatalogModal";
import CatalogTable from "../../../shared/components/CatalogTable";
import ConfirmFormModal from "../../../shared/components/ConfirmFormModal";
import PageTabs from "../../../shared/components/PageTabs";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import { getCatalogPermissions } from "../../../shared/utils/iamPermissions";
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

function SessionPanel({ tab, profile, authenticated, permissions }) {
  const allowed = authenticated && (tab === "mine" || permissions.read);
  const [data, setData] = useState(tab === "stats" ? null : []);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revokeError, setRevokeError] = useState("");
  const [viewRecord, setViewRecord] = useState(null);
  const [revokeRecord, setRevokeRecord] = useState(null);
  const requestId = useRef(0);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;

  const load = useCallback(async () => {
    if (!allowed) return false;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await LOADERS[tab]();
      if (currentRequest !== requestId.current) return false;
      setData(result);
      return true;
    } catch (requestError) {
      if (currentRequest !== requestId.current) return false;
      setData(tab === "stats" ? null : []);
      setError(requestError.message);
      return false;
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [allowed, tab]);

  useEffect(() => {
    load();
    return () => { requestId.current += 1; };
  }, [load]);

  const refresh = async () => {
    if (await load()) {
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
      await load();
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

  return (
    <div className="catalog-page">
      {error && <div className="catalog-error" role="alert">{error}</div>}
      {tab === "stats" ? (
        <section aria-label="Estadísticas de sesiones">
          <div className="catalog-modal__actions">
            <button type="button" className="catalog-secondary" onClick={refresh} disabled={loading}>
              Actualizar
            </button>
          </div>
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
      ) : (
        <CatalogTable
          catalogType="sessions"
          data={data}
          loading={loading}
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
  const idPrefix = useId();
  const selectedTab = TABS.find((tab) => tab.id === activeTab);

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
        />
      </div>
    </PageContainer>
  );
}
