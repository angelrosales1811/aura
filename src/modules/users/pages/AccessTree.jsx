import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Download,
  Network,
  RefreshCw,
  Search,
  TreePine,
  UserRound,
} from "lucide-react";
import PageContainer from "../../../shared/pages/PageContainer";
import {
  downloadFile,
  sanitizeFilename,
} from "../../../shared/utils/downloadFile";
import {
  AccessDetails,
  AccessMapView,
  AccessTreeView,
} from "../components/AccessTreeViews";
import UserSelector from "../components/UserSelector";
import useUserSelection from "../hooks/useUserSelection";
import { accessTreeServices } from "../services/accessTreeServices";
import {
  AccessTreeContractError,
  buildAccessGraph,
  buildAccessTree,
  buildAccessTreeExport,
  formatAccessTreeText,
  getAccessMetrics,
  normalizeAccessTree,
} from "../utils/accessTreeModel";

const METRICS = [
  ["applications", "Aplicaciones"],
  ["roles", "Roles"],
  ["modules", "Módulos"],
  ["resources", "Recursos"],
  ["permissionAssignments", "Asignaciones"],
  ["distinctPermissions", "Permisos distintos"],
];

const TYPE_FILTERS = [
  ["all", "Todos los tipos"],
  ["user", "Usuario"],
  ["application", "Aplicación"],
  ["role", "Rol"],
  ["module", "Módulo"],
  ["resource", "Recurso"],
  ["permission", "Permiso"],
];

function errorMessage(error) {
  if (error instanceof AccessTreeContractError) {
    return "La respuesta del servidor no tiene el formato esperado para el árbol de accesos.";
  }
  const statusMessages = {
    401: "La sesión no es válida o expiró. Inicia sesión nuevamente.",
    403: "No tienes autorización para consultar los accesos de este usuario.",
    404: "No se encontró el usuario o su árbol de accesos.",
    500: "El servidor tuvo un problema al consultar los accesos. Inténtalo más tarde.",
  };
  return (
    statusMessages[error?.status] ??
    "No se pudo cargar la información. Verifica tu conexión e inténtalo nuevamente."
  );
}

function AccessMetrics({ metrics }) {
  return (
    <dl className="access-summary__metrics" aria-label="Resumen de accesos">
      {METRICS.map(([key, label]) => (
        <div className="access-summary__metric" key={key}>
          <dt>{label}</dt>
          <dd>{metrics[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AccessTreePage() {
  const { state } = useLocation();
  const {
    users,
    selectedUserId,
    setSelectedUserId,
    loadingUsers,
    usersError,
    reloadUsers,
  } = useUserSelection({ initialUserId: state?.userId ?? "" });
  const [model, setModel] = useState(null);
  const [loadingTree, setLoadingTree] = useState(false);
  const [treeError, setTreeError] = useState("");
  const [reloadId, setReloadId] = useState(0);
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [view, setView] = useState("tree");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedNodeId, setSelectedNodeId] = useState("");

  useEffect(() => {
    if (!selectedUserId) {
      setModel(null);
      setLoadingTree(false);
      return undefined;
    }

    let active = true;
    setLoadingTree(true);
    setTreeError("");
    accessTreeServices
      .getAccessTree(selectedUserId)
      .then((response) => normalizeAccessTree(response))
      .then((nextModel) => {
        if (active) {
          setModel(nextModel);
          setSelectedNodeId("");
        }
      })
      .catch((error) => {
        if (active) {
          setModel(null);
          setTreeError(errorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoadingTree(false);
      });
    return () => {
      active = false;
    };
  }, [selectedUserId, reloadId]);

  const applications = model?.applications ?? [];
  const selectedApplication = applications.find(
    (application) => application.entityId === selectedApplicationId,
  );
  const scopedApplicationId = selectedApplication ? selectedApplicationId : "";
  const treeRoot = useMemo(
    () => (model ? buildAccessTree(model, scopedApplicationId) : null),
    [model, scopedApplicationId],
  );
  const graphRoot = useMemo(
    () => (model ? buildAccessGraph(model, scopedApplicationId) : null),
    [model, scopedApplicationId],
  );
  const metrics = useMemo(
    () => (model ? getAccessMetrics(model, scopedApplicationId) : null),
    [model, scopedApplicationId],
  );
  const userName = model?.user.label ?? "";
  const userFileName = sanitizeFilename(userName);
  const usersErrorMessage = usersError ? errorMessage(usersError) : "";

  const selectUser = (event) => {
    setSelectedUserId(event.target.value);
    setModel(null);
    setSelectedApplicationId("");
    setSelectedNodeId("");
    setQuery("");
    setTypeFilter("all");
    setTreeError("");
  };

  const selectApplication = (event) => {
    setSelectedApplicationId(event.target.value);
    setSelectedNodeId("");
  };

  const refresh = () => {
    if (selectedUserId) setReloadId((current) => current + 1);
  };

  const exportJson = () => {
    if (!model) return;
    downloadFile(
      `access-tree-${userFileName}.json`,
      JSON.stringify(
        buildAccessTreeExport(model, scopedApplicationId),
        null,
        2,
      ),
      "application/json;charset=utf-8",
    );
  };

  const exportText = () => {
    if (!model) return;
    downloadFile(
      `access-tree-${userFileName}.txt`,
      formatAccessTreeText(model, scopedApplicationId),
      "text/plain;charset=utf-8",
    );
  };

  return (
    <PageContainer
      title="Árbol de Acceso"
      description="Exploración y diagnóstico de roles, módulos, recursos y permisos."
    >
      <div className="access-page">
        <section
          className="access-toolbar"
          aria-label="Filtros del árbol de accesos"
        >
          <UserSelector
            id="access-tree-user"
            users={users}
            selectedUserId={selectedUserId}
            onChange={selectUser}
            disabled={loadingUsers}
          />
          <div className="access-toolbar__field access-toolbar__field--application">
            <label htmlFor="access-tree-application">Aplicación</label>
            <select
              id="access-tree-application"
              value={scopedApplicationId}
              onChange={selectApplication}
              disabled={!applications.length}
            >
              <option value="">Todas las aplicaciones</option>
              {applications.map((application) => (
                <option key={application.id} value={application.entityId ?? ""}>
                  {application.label}
                  {application.entity.code
                    ? ` (${application.entity.code})`
                    : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="access-toolbar__field access-toolbar__field--search">
            <label htmlFor="access-tree-search">Buscar</label>
            <div className="access-toolbar__search">
              <Search size={16} aria-hidden="true" />
              <input
                id="access-tree-search"
                type="search"
                placeholder="Nombre, código o UUID"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                disabled={!model}
              />
            </div>
          </div>
          <div className="access-toolbar__field access-toolbar__field--type">
            <label htmlFor="access-tree-type">Tipo</label>
            <select
              id="access-tree-type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              disabled={!model}
            >
              {TYPE_FILTERS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="access-toolbar__actions">
            <button
              type="button"
              onClick={refresh}
              disabled={!selectedUserId || loadingTree}
              title="Actualizar accesos"
            >
              <RefreshCw size={16} aria-hidden="true" />
              <span>Actualizar</span>
            </button>
            <button
              type="button"
              onClick={exportText}
              disabled={!model}
              title="Exportar árbol como TXT"
            >
              <Download size={16} aria-hidden="true" />
              <span>TXT</span>
            </button>
            <button
              type="button"
              onClick={exportJson}
              disabled={!model}
              title="Exportar representación normalizada como JSON"
            >
              <Download size={16} aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </section>

        {(usersErrorMessage || treeError) && (
          <div className="access-page__error" role="alert">
            <p>{usersErrorMessage || treeError}</p>
            <button type="button" onClick={usersError ? reloadUsers : refresh}>
              Reintentar
            </button>
          </div>
        )}

        {loadingUsers ? (
          <div className="access-page__state" role="status">
            Cargando usuarios...
          </div>
        ) : usersError ? null : !selectedUserId ? (
          <div className="access-page__state">
            <UserRound size={22} aria-hidden="true" />
            <span>No hay usuarios disponibles para consultar.</span>
          </div>
        ) : loadingTree ? (
          <div className="access-page__state" role="status">
            Cargando el árbol de accesos...
          </div>
        ) : treeError ? null : model && metrics ? (
          <>
            <section
              className="access-summary"
              aria-label="Resumen del usuario y accesos"
            >
              <div className="access-summary__identity">
                <UserRound size={21} aria-hidden="true" />
                <div>
                  <h2>{model.user.label}</h2>
                  <p>
                    {String(model.user.entity.email ?? "Correo no disponible")}
                  </p>
                  <small>ID: {model.user.entityId ?? "No disponible"}</small>
                </div>
              </div>
              <div className="access-summary__application">
                <span>Aplicación</span>
                <strong>
                  {selectedApplication?.label ?? "Todas las aplicaciones"}
                </strong>
                <small>
                  {selectedApplication
                    ? String(selectedApplication.entity.code ?? "")
                    : `${applications.length} aplicación(es)`}
                </small>
              </div>
              <AccessMetrics metrics={metrics} />
            </section>

            {applications.length === 0 && (
              <div className="access-page__empty-note" role="status">
                Este usuario no tiene aplicaciones asociadas.
              </div>
            )}

            {model.diagnostics.length > 0 && (
              <details className="access-page__diagnostics">
                <summary>
                  La respuesta contiene {model.diagnostics.length}{" "}
                  observación(es) de integridad
                </summary>
                <ul>
                  {model.diagnostics.slice(0, 5).map((diagnostic, index) => (
                    <li
                      key={`${diagnostic.nodeId}-${diagnostic.type}-${index}`}
                    >
                      {diagnostic.message}
                    </li>
                  ))}
                  {model.diagnostics.length > 5 && (
                    <li>
                      Y {model.diagnostics.length - 5} observación(es) más.
                    </li>
                  )}
                </ul>
              </details>
            )}

            <section
              className="access-explorer"
              aria-label="Explorador de accesos"
            >
              <header className="access-explorer__header">
                <div>
                  <h2>Explorador de accesos</h2>
                  <p>Identity Access Management</p>
                </div>
                <div className="access-explorer__header-tools">
                  <button
                    type="button"
                    className={view === "tree" ? "is-active" : ""}
                    onClick={() => setView("tree")}
                    aria-pressed={view === "tree"}
                  >
                    <TreePine size={16} aria-hidden="true" />
                    Árbol Jerárquico
                  </button>
                  <button
                    type="button"
                    className={view === "map" ? "is-active" : ""}
                    onClick={() => setView("map")}
                    aria-pressed={view === "map"}
                  >
                    <Network size={16} aria-hidden="true" />
                    Mapa RBAC
                  </button>
                  <button
                    type="button"
                    className="access-explorer__clear"
                    onClick={() => {
                      setQuery("");
                      setTypeFilter("all");
                      setSelectedNodeId("");
                    }}
                    title="Restablecer búsqueda, filtros y selección"
                  >
                    Restablecer
                  </button>
                </div>
              </header>

              <div className="access-explorer__content">
                <div className="access-explorer__visualization">
                  {view === "tree" ? (
                    <AccessTreeView
                      root={treeRoot}
                      query={query}
                      typeFilter={typeFilter}
                      selectedNodeId={selectedNodeId}
                      onSelect={(node) => setSelectedNodeId(node.id)}
                    />
                  ) : (
                    <AccessMapView
                      root={graphRoot}
                      query={query}
                      typeFilter={typeFilter}
                      selectedNodeId={selectedNodeId}
                      onSelect={(node) => setSelectedNodeId(node?.id ?? "")}
                    />
                  )}
                </div>
                <AccessDetails
                  root={treeRoot}
                  selectedNodeId={selectedNodeId}
                  onClear={() => setSelectedNodeId("")}
                />
              </div>

              <footer className="access-explorer__footer">
                Los permisos de recursos representan accesos efectivos. El
                contrato no identifica permisos por rol ni una relación
                rol→módulo.
              </footer>
            </section>
          </>
        ) : null}
      </div>
    </PageContainer>
  );
}
