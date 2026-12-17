import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CircleDot,
  Copy,
  Download,
  Layers3,
  Network,
  PanelTop,
  RefreshCw,
  Search,
  TreePine,
  UserRound,
} from "lucide-react";
import { catalogServices } from "../../administration/services/catalogServices";
import IconRenderer from "../../../shared/components/IconRenderer";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import {
  downloadFile,
  sanitizeFilename,
} from "../../../shared/utils/downloadFile";
import {
  AccessMapView,
  AccessTreeView,
  EntityDetailsPanel,
} from "../components/AccessTreeViews";
import UserSelector from "../components/UserSelector";
import useUserSelection from "../hooks/useUserSelection";
import { navigationTreeServices } from "../services/navigationTreeServices";
import { flattenTree } from "../utils/treeModel";
import {
  buildNavigationTree,
  buildNavigationTreeExport,
  formatNavigationTreeText,
  getNavigationMetrics,
  NavigationTreeContractError,
  normalizeNavigationTree,
} from "../utils/navigationTreeModel";

const METRICS = [
  ["applications", "Aplicaciones"],
  ["unidentifiedApplicationGroups", "Grupos sin ID"],
  ["menus", "Menús"],
  ["itemInstances", "Elementos"],
  ["uniqueItems", "Elementos únicos"],
  ["distinctRoutes", "Rutas distintas"],
  ["menusWithoutItems", "Menús vacíos"],
  ["itemsWithoutRoute", "Elementos sin ruta"],
];

const TYPE_FILTERS = [
  ["all", "Todos los tipos"],
  ["user", "Usuario"],
  ["application", "Aplicación"],
  ["menu", "Menú"],
  ["item", "Elemento"],
];

const ROUTE_FILTERS = [
  ["all", "Todas las rutas"],
  ["with-route", "Con ruta"],
  ["without-route", "Sin ruta"],
];

const NODE_ICONS = {
  user: UserRound,
  application: Layers3,
  menu: PanelTop,
  item: CircleDot,
};

function errorMessage(error) {
  if (error instanceof NavigationTreeContractError) {
    return "La respuesta del servidor no tiene el formato esperado para el árbol de navegación.";
  }
  const statusMessages = {
    401: "La sesión no es válida o expiró. Inicia sesión nuevamente.",
    403: "No tienes autorización para consultar la navegación de este usuario.",
    404: "No se encontró el usuario o su árbol de navegación.",
    500: "El servidor tuvo un problema al consultar la navegación. Inténtalo más tarde.",
  };
  return (
    statusMessages[error?.status] ??
    "No se pudo cargar la información. Verifica tu conexión e inténtalo nuevamente."
  );
}

function applicationErrorMessage(error) {
  const message = errorMessage(error);
  return `No se pudo actualizar el catálogo. Se conservarán los nombres conocidos y se mostrarán los ID cuando no haya un nombre disponible. ${message}`;
}

function nodeSubtitle(node) {
  if (node.type === "user") {
    return String(node.entity.email ?? node.entity.id ?? "");
  }
  if (node.type === "application") {
    return node.applicationId ?? "ID no disponible";
  }
  if (node.type === "menu") {
    return `${node.children.length} elemento(s)`;
  }
  if (node.type === "item") {
    return node.route || "Sin ruta";
  }
  return "";
}

function renderNodeIcon(node) {
  const Icon = NODE_ICONS[node.type] ?? Network;
  const iconName =
    node.type === "menu" || node.type === "item" ? node.entity.icon : null;
  return (
    <span aria-hidden="true">
      {iconName ? (
        <IconRenderer name={iconName} size={15} />
      ) : (
        <Icon size={15} />
      )}
    </span>
  );
}

function NavigationMetrics({ metrics }) {
  return (
    <dl className="access-summary__metrics" aria-label="Resumen de navegación">
      {METRICS.map(([key, label]) => (
        <div className="access-summary__metric" key={key}>
          <dt>{label}</dt>
          <dd>{metrics[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

function DetailValue({ value, label, onCopy }) {
  return (
    <span className="navigation-tree__detail-value">
      <span>{value}</span>
      {onCopy && (
        <button
          type="button"
          className="navigation-tree__copy"
          onClick={() => onCopy(label, value)}
          aria-label={`Copiar ${label}`}
          title={`Copiar ${label}`}
        >
          <Copy size={14} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

export default function NavigationTreePage() {
  const {
    users,
    selectedUserId,
    setSelectedUserId,
    loadingUsers,
    usersError,
    reloadUsers,
  } = useUserSelection();
  const snackbar = useSnackbar();
  const [model, setModel] = useState(null);
  const [loadingTree, setLoadingTree] = useState(false);
  const [treeError, setTreeError] = useState(null);
  const [reloadId, setReloadId] = useState(0);
  const applicationCatalogRef = useRef([]);
  const [applicationCatalogError, setApplicationCatalogError] = useState(null);
  const [applicationCatalogReloadId, setApplicationCatalogReloadId] =
    useState(0);
  const [selectedApplicationNodeId, setSelectedApplicationNodeId] =
    useState("");
  const [selectedMenuNodeId, setSelectedMenuNodeId] = useState("");
  const [view, setView] = useState("tree");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [routeFilter, setRouteFilter] = useState("all");
  const [selectedNodeId, setSelectedNodeId] = useState("");

  useEffect(() => {
    let active = true;
    setApplicationCatalogError(null);
    catalogServices.applications
      .getAll({ includeInactive: "true" })
      .then((records) => {
        if (!active) return;
        applicationCatalogRef.current = records;
        setModel((current) =>
          current ? normalizeNavigationTree(current.raw, records) : current,
        );
      })
      .catch((error) => {
        if (active) setApplicationCatalogError(error);
      });
    return () => {
      active = false;
    };
  }, [applicationCatalogReloadId]);

  useEffect(() => {
    if (!selectedUserId) {
      setModel(null);
      setLoadingTree(false);
      return undefined;
    }

    let active = true;
    setLoadingTree(true);
    setTreeError(null);
    navigationTreeServices
      .getNavigationTree(selectedUserId)
      .then((response) =>
        normalizeNavigationTree(response, applicationCatalogRef.current),
      )
      .then((nextModel) => {
        if (!active) return;
        setModel(nextModel);
        setSelectedApplicationNodeId("");
        setSelectedMenuNodeId("");
        setSelectedNodeId("");
      })
      .catch((error) => {
        if (!active) return;
        setModel(null);
        setTreeError(error);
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
    (application) => application.id === selectedApplicationNodeId,
  );
  const scopedApplicationNodeId = selectedApplication?.id ?? "";
  const menuOptions = applications
    .filter(
      (application) =>
        !scopedApplicationNodeId || application.id === scopedApplicationNodeId,
    )
    .flatMap((application) =>
      application.children.map((menu) => ({
        ...menu,
        applicationLabel: application.label,
      })),
    );
  const selectedMenu = menuOptions.find(
    (menu) => menu.id === selectedMenuNodeId,
  );
  const scopedMenuNodeId = selectedMenu?.id ?? "";
  const treeRoot = useMemo(
    () =>
      model
        ? buildNavigationTree(model, scopedApplicationNodeId, scopedMenuNodeId)
        : null,
    [model, scopedApplicationNodeId, scopedMenuNodeId],
  );
  const metrics = useMemo(
    () =>
      model
        ? getNavigationMetrics(model, scopedApplicationNodeId, scopedMenuNodeId)
        : null,
    [model, scopedApplicationNodeId, scopedMenuNodeId],
  );
  const routePredicate = useCallback(
    (node) => {
      if (node.type !== "item" || routeFilter === "all") return true;
      const hasRoute = Boolean(node.route?.trim());
      return routeFilter === "with-route" ? hasRoute : !hasRoute;
    },
    [routeFilter],
  );
  const selectedNode = flattenTree(treeRoot).find(
    ({ node }) => node.id === selectedNodeId,
  )?.node;
  const userName = model?.user.label ?? "";
  const userFileName = sanitizeFilename(userName);
  const usersErrorMessage = usersError ? errorMessage(usersError) : "";
  const treeErrorMessage = treeError ? errorMessage(treeError) : "";

  const selectUser = (event) => {
    setSelectedUserId(event.target.value);
    setModel(null);
    setSelectedApplicationNodeId("");
    setSelectedMenuNodeId("");
    setSelectedNodeId("");
    setQuery("");
    setTypeFilter("all");
    setRouteFilter("all");
    setTreeError(null);
  };

  const selectApplication = (event) => {
    setSelectedApplicationNodeId(event.target.value);
    setSelectedMenuNodeId("");
    setSelectedNodeId("");
  };

  const selectMenu = (event) => {
    setSelectedMenuNodeId(event.target.value);
    setSelectedNodeId("");
  };

  const refresh = () => {
    if (selectedUserId) setReloadId((current) => current + 1);
  };

  const exportJson = () => {
    if (!model) return;
    downloadFile(
      `navigation-tree-${userFileName}.json`,
      JSON.stringify(
        buildNavigationTreeExport(
          model,
          scopedApplicationNodeId,
          scopedMenuNodeId,
        ),
        null,
        2,
      ),
      "application/json;charset=utf-8",
    );
  };

  const exportText = () => {
    if (!model) return;
    downloadFile(
      `navigation-tree-${userFileName}.txt`,
      formatNavigationTreeText(
        model,
        scopedApplicationNodeId,
        scopedMenuNodeId,
      ),
      "text/plain;charset=utf-8",
    );
  };

  const copyValue = async (label, value) => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("El navegador no permite copiar al portapapeles.");
      }
      await navigator.clipboard.writeText(String(value));
      snackbar.success("Copiado", `${label} copiado al portapapeles.`);
    } catch (error) {
      snackbar.error(
        "No se pudo copiar",
        error?.message ??
          "El navegador no permitió copiar el valor al portapapeles.",
      );
    }
  };

  const detailFields = [];
  if (selectedNode) {
    const typeLabels = {
      user: "Usuario",
      application: "Aplicación",
      menu: "Menú",
      item: "Elemento",
    };
    const idLabel =
      selectedNode.type === "item"
        ? "ID del elemento"
        : selectedNode.type === "menu"
          ? "ID del menú"
          : selectedNode.type === "application"
            ? "ID de aplicación"
            : "ID de usuario";
    detailFields.push([
      idLabel,
      selectedNode.entityId ? (
        <DetailValue
          key={idLabel}
          value={selectedNode.entityId}
          label={idLabel}
          onCopy={copyValue}
        />
      ) : (
        "No disponible"
      ),
    ]);
    if (selectedNode.applicationId && selectedNode.type !== "application") {
      detailFields.push([
        "ID de aplicación",
        <DetailValue
          key="applicationId"
          value={selectedNode.applicationId}
          label="ID de aplicación"
          onCopy={copyValue}
        />,
      ]);
    }
    if (selectedNode.entity.icon !== undefined) {
      detailFields.push(["Icono", String(selectedNode.entity.icon)]);
    }
    if (selectedNode.type === "user") {
      detailFields.push([
        "Correo",
        String(selectedNode.entity.email ?? "No disponible"),
      ]);
    }
    if (selectedNode.type === "item") {
      detailFields.push([
        "Ruta",
        selectedNode.route ? (
          <DetailValue
            key="route"
            value={selectedNode.route}
            label="ruta"
            onCopy={copyValue}
          />
        ) : (
          "Sin ruta"
        ),
      ]);
    }
    const parent = flattenTree(treeRoot).find(
      ({ node }) => node.id === selectedNode.parentId,
    )?.node;
    if (parent) detailFields.push(["Agrupado bajo", parent.label]);
    detailFields.unshift(["Tipo", typeLabels[selectedNode.type]]);
  }

  return (
    <PageContainer
      title="Árbol de Navegación"
      description="Explora las aplicaciones, menús y destinos de navegación asignados a un usuario."
    >
      <div className="access-page navigation-tree">
        <section
          className="access-toolbar"
          aria-label="Filtros del árbol de navegación"
        >
          <UserSelector
            id="navigation-tree-user"
            users={users}
            selectedUserId={selectedUserId}
            onChange={selectUser}
            disabled={loadingUsers}
          />
          <div className="access-toolbar__field access-toolbar__field--application">
            <label htmlFor="navigation-tree-application">Aplicación</label>
            <select
              id="navigation-tree-application"
              value={scopedApplicationNodeId}
              onChange={selectApplication}
              disabled={!applications.length}
            >
              <option value="">Todas las aplicaciones</option>
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.label}
                </option>
              ))}
            </select>
          </div>
          <div className="access-toolbar__field">
            <label htmlFor="navigation-tree-menu">Menú</label>
            <select
              id="navigation-tree-menu"
              value={scopedMenuNodeId}
              onChange={selectMenu}
              disabled={!menuOptions.length}
            >
              <option value="">Todos los menús</option>
              {menuOptions.map((menu) => (
                <option key={menu.id} value={menu.id}>
                  {scopedApplicationNodeId
                    ? menu.label
                    : `${menu.label} (${menu.applicationLabel})`}
                </option>
              ))}
            </select>
          </div>
          <div className="access-toolbar__field access-toolbar__field--search">
            <label htmlFor="navigation-tree-search">Buscar</label>
            <div className="access-toolbar__search">
              <Search size={16} aria-hidden="true" />
              <input
                id="navigation-tree-search"
                type="search"
                placeholder="Nombre, ruta, UUID o applicationId"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                disabled={!model}
              />
            </div>
          </div>
          <div className="access-toolbar__field access-toolbar__field--type">
            <label htmlFor="navigation-tree-type">Tipo</label>
            <select
              id="navigation-tree-type"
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
          <div className="access-toolbar__field">
            <label htmlFor="navigation-tree-route">Rutas</label>
            <select
              id="navigation-tree-route"
              value={routeFilter}
              onChange={(event) => setRouteFilter(event.target.value)}
              disabled={!model}
            >
              {ROUTE_FILTERS.map(([value, label]) => (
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
              title="Actualizar navegación"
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

        {(usersErrorMessage || treeErrorMessage) && (
          <div className="access-page__error" role="alert">
            <p>{usersErrorMessage || treeErrorMessage}</p>
            <button type="button" onClick={usersError ? reloadUsers : refresh}>
              Reintentar
            </button>
          </div>
        )}

        {applicationCatalogError && (
          <div className="navigation-tree__catalog-warning" role="status">
            <span>{applicationErrorMessage(applicationCatalogError)}</span>
            <button
              type="button"
              onClick={() =>
                setApplicationCatalogReloadId((current) => current + 1)
              }
            >
              Reintentar catálogo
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
            Cargando el árbol de navegación...
          </div>
        ) : treeError ? null : model && metrics ? (
          <>
            <section
              className="access-summary"
              aria-label="Resumen del usuario y navegación"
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
                <span>Ámbito</span>
                <strong>
                  {selectedMenu?.label ??
                    selectedApplication?.label ??
                    "Todas las aplicaciones"}
                </strong>
                <small>
                  {`${metrics.applications} aplicación(es) con ID · ${metrics.unidentifiedApplicationGroups} grupo(s) sin ID`}
                </small>
              </div>
              <NavigationMetrics metrics={metrics} />
            </section>

            {applications.length === 0 && (
              <div className="access-page__empty-note" role="status">
                Este usuario no tiene menús de navegación asociados.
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
              aria-label="Explorador de navegación"
            >
              <header className="access-explorer__header">
                <div>
                  <h2>Explorador de navegación</h2>
                  <p>Usuario → Aplicación → Menú → Elemento</p>
                </div>
                <div className="access-explorer__header-tools">
                  <button
                    type="button"
                    className={view === "tree" ? "is-active" : ""}
                    onClick={() => setView("tree")}
                    aria-pressed={view === "tree"}
                  >
                    <TreePine size={16} aria-hidden="true" />
                    Árbol jerárquico
                  </button>
                  <button
                    type="button"
                    className={view === "map" ? "is-active" : ""}
                    onClick={() => setView("map")}
                    aria-pressed={view === "map"}
                  >
                    <Network size={16} aria-hidden="true" />
                    Mapa de navegación
                  </button>
                  <button
                    type="button"
                    className="access-explorer__clear"
                    onClick={() => {
                      setQuery("");
                      setTypeFilter("all");
                      setRouteFilter("all");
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
                      predicate={routePredicate}
                      renderIcon={renderNodeIcon}
                      getNodeLabel={(node) => node.label}
                      getNodeSubtitle={nodeSubtitle}
                      treeLabel="Jerarquía de navegación"
                      selectedNodeId={selectedNodeId}
                      onSelect={(node) => setSelectedNodeId(node.id)}
                    />
                  ) : (
                    <AccessMapView
                      root={treeRoot}
                      query={query}
                      typeFilter={typeFilter}
                      predicate={routePredicate}
                      renderIcon={renderNodeIcon}
                      getNodeLabel={(node) => node.label}
                      getNodeSubtitle={nodeSubtitle}
                      mapLabel="Mapa de navegación"
                      relationshipLabel="Relaciones usuario-aplicación, aplicación-menú y menú-elemento, según los datos del usuario."
                      legend={
                        <div
                          className="access-map__legend"
                          aria-label="Leyenda del mapa"
                        >
                          <span>
                            Las conexiones muestran únicamente la jerarquía
                            recibida del servicio de navegación.
                          </span>
                          <span>
                            Una ruta es un destino de navegación; no representa
                            permisos ni autorización.
                          </span>
                        </div>
                      }
                      selectedNodeId={selectedNodeId}
                      onSelect={(node) => setSelectedNodeId(node?.id ?? "")}
                    />
                  )}
                </div>
                <EntityDetailsPanel
                  node={selectedNode}
                  fields={detailFields}
                  typeLabel={
                    selectedNode
                      ? {
                          user: "Usuario",
                          application: "Aplicación",
                          menu: "Menú",
                          item: "Elemento",
                        }[selectedNode.type]
                      : undefined
                  }
                  emptyMessage="Selecciona usuario, aplicación, menú o elemento para consultar sus detalles."
                  onClear={() => setSelectedNodeId("")}
                />
              </div>

              <footer className="access-explorer__footer">
                La ruta describe un destino de navegación y no constituye una
                regla de autorización.
              </footer>
            </section>
          </>
        ) : null}
      </div>
    </PageContainer>
  );
}
