import { ExternalLink, Eye, Network, Shield } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuthStore } from "../../../services/auth/authStore";
import {
  getPendingRequestCount,
  subscribeToPendingRequests,
} from "../../../services/http/requestTracker";
import { useMenuStore } from "../../../services/menu/menuStore";
import Avatar from "../../../shared/components/Avatar";
import CatalogModal from "../../../shared/components/CatalogModal";
import PageContainer from "../../../shared/pages/PageContainer";
import { formatDateTime } from "../../../shared/utils/formatDateTime";
import { getInitials } from "../../../shared/utils/getInitials";
import { getCatalogPermissions } from "../../../shared/utils/iamPermissions";
import {
  applicationsService,
  rolesService,
  usersService,
} from "../../administration/services/catalogServices";
import { userRolesService } from "../../relations/services/relationServices";
import UserSelector, {
  findUserByEmail,
  isUserSearchTermValid,
  USER_SEARCH_MINIMUM_CHARACTERS,
  userOptionLabel,
} from "../components/UserSelector";

const ROLES_PATH = "/usuarios/roles_usuario";
const TREE_PATH = "/usuarios/arbol_acceso";
const RELATIONS_PATH = "/relaciones/accesos";

function hasMenuRoute(menus, route) {
  return menus.some((menu) => menu.items?.some((item) => item.route === route));
}

function messageFor(error) {
  if (error?.status === 401)
    return "La sesión expiró. Inicia sesión nuevamente.";
  if (error?.status === 403)
    return "No tienes autorización para consultar esta información.";
  if (error?.status === 404)
    return "El usuario o la información solicitada ya no está disponible.";
  if (error instanceof TypeError)
    return "No fue posible conectar con el servidor. Inténtalo nuevamente.";
  return (
    error?.message ||
    "No fue posible consultar el servidor. Inténtalo nuevamente."
  );
}

const USER_SEARCH_ERROR =
  "No fue posible consultar los usuarios. Intenta nuevamente.";

function statusText(active, subject) {
  if (active === true)
    return `${subject} ${subject === "Asignación" ? "activa" : "activo"}`;
  if (active === false)
    return `${subject} ${subject === "Asignación" ? "inactiva" : "inactivo"}`;
  return `${subject}: sin información`;
}

function Status({ active, subject }) {
  return (
    <span
      className={`catalog-status${active === true ? " catalog-status--active" : active === false ? " catalog-status--inactive" : ""}`}
    >
      {statusText(active, subject)}
    </span>
  );
}

function validateData(userId, user, assignments) {
  if (
    !user ||
    typeof user !== "object" ||
    Array.isArray(user) ||
    String(user.id) !== userId
  ) {
    throw new Error("La respuesta del perfil no tiene el formato esperado.");
  }
  if (
    assignments.some(
      (item) =>
        !item ||
        !item.id ||
        !item.role_id ||
        String(item.user_id) !== userId ||
        (item.active !== true && item.active !== false),
    )
  ) {
    throw new Error(
      "La respuesta de asignaciones no tiene el formato esperado.",
    );
  }
}

function userName(user) {
  return [user.full_name, user.fullName, user.email, String(user.id)]
    .find((value) => typeof value === "string" && value.trim())
    ?.trim();
}

export function UserRolesIdentity({ user }) {
  return (
    <section
      className="access-summary user-roles__identity"
      aria-label={`Identidad de ${userName(user)}${user.email ? `, ${user.email}` : ""}`}
    >
      <Avatar
        className="user-roles__avatar"
        src={user.avatar_url}
        fallback={getInitials(userName(user))}
      />
      <span className="user-roles__updated">
        Actualizado: {formatDateTime(user.updated_at ?? user.updatedAt)}
      </span>
      <Status active={user.active} subject="Usuario" />
    </section>
  );
}

export default function UserRolesPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = useRef(searchParams.get("email")?.trim() ?? "");
  const profile = useAuthStore((state) => state.user);
  const sessionStatus = useAuthStore((state) => state.sessionStatus);
  const menus = useMenuStore((state) => state.menus);
  const userPermissions = getCatalogPermissions(profile, "users", "app_aim");
  const canRead = userPermissions.read && hasMenuRoute(menus, ROLES_PATH);
  const canReadRoles = getCatalogPermissions(profile, "roles", "app_aim").read;
  const canReadApplications = getCatalogPermissions(
    profile,
    "applications",
    "app_aim",
  ).read;
  const canSeeTree = canRead && hasMenuRoute(menus, TREE_PATH);
  const canManage =
    canRead &&
    userPermissions.create &&
    canReadRoles &&
    hasMenuRoute(menus, RELATIONS_PATH);
  const [query, setQuery] = useState(initialEmail.current);
  const [searchState, setSearchState] = useState({
    query: "",
    users: [],
    loading: false,
    error: "",
    completed: false,
  });
  const [searchRetry, setSearchRetry] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const firstSearchStarted = useRef(false);
  const previousRetry = useRef(searchRetry);
  const searchInputRef = useRef(null);
  const initialFocusHandled = useRef(false);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [extra, setExtra] = useState(null);
  const [detail, setDetail] = useState(null);
  const selectedId = selectedUser ? String(selectedUser.id) : "";
  const pendingRequests = useSyncExternalStore(
    subscribeToPendingRequests,
    getPendingRequestCount,
    getPendingRequestCount,
  );

  useEffect(() => {
    if (!canRead || pendingRequests > 0 || initialFocusHandled.current) return;
    const timer = setTimeout(() => {
      if (!searchInputRef.current || getPendingRequestCount() > 0) return;
      initialFocusHandled.current = true;
      if (document.activeElement === document.body) {
        searchInputRef.current.focus();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [canRead, pendingRequests]);

  useEffect(() => {
    setDetail(null);
  }, [canRead, canReadRoles, canReadApplications]);

  useEffect(() => {
    const text = query.trim();
    if (
      !canRead ||
      (selectedUser && text === userOptionLabel(selectedUser)) ||
      !isUserSearchTermValid(text)
    ) {
      setSearchState({
        query: text,
        users: [],
        loading: false,
        error: "",
        completed: false,
      });
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    const retrying = previousRetry.current !== searchRetry;
    previousRetry.current = searchRetry;
    setSearchState({
      query: text,
      users: [],
      loading: true,
      error: "",
      completed: false,
    });
    const timer = setTimeout(
      () => {
        firstSearchStarted.current = true;
        usersService
          .getAll(
            { search: text },
            {
              signal: controller.signal,
              strict: true,
              showGlobalLoading: false,
            },
          )
          .then((users) => {
            if (users.some((user) => !user?.id))
              throw new Error(
                "La búsqueda devolvió un usuario sin identificador.",
              );
            if (active)
              setSearchState({
                query: text,
                users,
                loading: false,
                error: "",
                completed: true,
              });
          })
          .catch((error) => {
            if (active) {
              setSearchState({
                query: text,
                users: [],
                loading: false,
                error: USER_SEARCH_ERROR,
                completed: true,
              });
              if (error?.status === 401 || error?.status === 403) {
                setSelectedUser(null);
                setData(null);
                setExtra(null);
                setDetail(null);
              }
            }
          });
      },
      retrying || !firstSearchStarted.current ? 0 : 3000,
    );
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [canRead, query, searchRetry, selectedUser]);

  useEffect(() => {
    if (!canRead || !selectedId) return undefined;
    let active = true;
    const controller = new AbortController();
    setData(null);
    setExtra(null);
    setLoadError("");
    Promise.all([
      usersService.getById(selectedId, {
        signal: controller.signal,
        showGlobalLoading: false,
      }),
      userRolesService.getAll(selectedId, {
        signal: controller.signal,
        strict: true,
        showGlobalLoading: false,
      }),
    ])
      .then(([user, assignments]) => {
        validateData(selectedId, user, assignments);
        if (active) setData({ userId: selectedId, user, assignments });
      })
      .catch((error) => {
        if (active) setLoadError(messageFor(error));
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [canRead, selectedId, reload]);

  useEffect(() => {
    if (
      !canRead ||
      !data ||
      data.userId !== selectedId ||
      !canReadRoles ||
      !data.assignments.length
    )
      return undefined;
    let active = true;
    const controller = new AbortController();
    const roleIds = [
      ...new Set(data.assignments.map((item) => String(item.role_id))),
    ];
    setExtra({
      userId: selectedId,
      roles: {},
      applications: {},
      loading: true,
      warning: "",
    });
    async function loadExtra() {
      const results = await Promise.allSettled(
        roleIds.map((id) =>
          rolesService.getById(id, {
            signal: controller.signal,
            showGlobalLoading: false,
          }),
        ),
      );
      const roles = {};
      let failed = false;
      results.forEach((result, index) => {
        if (
          result.status === "fulfilled" &&
          result.value &&
          String(result.value.id) === roleIds[index]
        ) {
          roles[roleIds[index]] = result.value;
        } else {
          failed = true;
        }
      });
      const applicationIds = [
        ...new Set(
          Object.values(roles)
            .map((role) => role.applicationId ?? role.application_id)
            .filter(Boolean)
            .map(String),
        ),
      ];
      const applications = {};
      if (canReadApplications) {
        const appResults = await Promise.allSettled(
          applicationIds.map((id) =>
            applicationsService.getById(id, {
              signal: controller.signal,
              showGlobalLoading: false,
            }),
          ),
        );
        appResults.forEach((result, index) => {
          if (
            result.status === "fulfilled" &&
            result.value &&
            String(result.value.id) === applicationIds[index]
          ) {
            applications[applicationIds[index]] = result.value;
          } else {
            failed = true;
          }
        });
      }
      if (active)
        setExtra({
          userId: selectedId,
          roles,
          applications,
          loading: false,
          warning: failed
            ? "No se pudo consultar parte de la información adicional de roles o aplicaciones."
            : "",
        });
    }
    loadExtra();
    return () => {
      active = false;
      controller.abort();
    };
  }, [canRead, canReadRoles, canReadApplications, data, selectedId]);

  const users = useMemo(() => {
    const matchesCurrentQuery =
      searchState.query === query.trim() ? searchState.users : [];
    if (
      !selectedUser ||
      matchesCurrentQuery.some((user) => String(user.id) === selectedId)
    )
      return matchesCurrentQuery;
    return [selectedUser, ...matchesCurrentQuery];
  }, [searchState.query, searchState.users, query, selectedUser, selectedId]);
  const current = canRead && data?.userId === selectedId ? data : null;
  const currentExtra =
    canReadRoles && extra?.userId === selectedId ? extra : null;
  const searchStateMatchesQuery = searchState.query === query.trim();
  const autocompleteLoading = searchStateMatchesQuery
    ? searchState.loading
    : isUserSearchTermValid(query);

  const selectUser = (user) => {
    initialEmail.current = "";
    setSelectedUser(user);
    setQuery(userOptionLabel(user));
    setDetail(null);
    setLoadError("");
  };

  const changeUserQuery = (value) => {
    initialEmail.current = "";
    setSelectedUser(null);
    setQuery(value);
    setDetail(null);
    setLoadError("");
  };

  useEffect(() => {
    const email = initialEmail.current;
    if (
      !email ||
      selectedUser ||
      !searchState.completed ||
      searchState.query !== email
    ) {
      return;
    }
    const user = findUserByEmail(searchState.users, email);
    if (user) selectUser(user);
  }, [searchState, selectedUser, selectUser]);

  const openDetail = (assignment) => {
    const role = currentExtra?.roles[assignment.role_id];
    const applicationId = role?.applicationId ?? role?.application_id;
    const application = canReadApplications
      ? currentExtra?.applications[applicationId]
      : null;
    setDetail({
      canReadRoles,
      canReadApplications,
      record: {
        ...(role?.id ? { id: role.id } : {}),
        external_name:
          role?.external_name ??
          assignment.role_name ??
          String(assignment.role_id),
        ...(role?.internal_name != null
          ? { internal_name: role.internal_name }
          : {}),
        ...(role?.description != null ? { description: role.description } : {}),
        ...(application?.name ? { aplicacion: application.name } : {}),
        ...(typeof role?.active === "boolean"
          ? { estado_del_rol: role.active ? "Activo" : "Inactivo" }
          : {}),
        estado_de_la_asignacion: assignment.active ? "Activa" : "Inactiva",
      },
    });
  };

  return (
    <PageContainer
      title="Roles de Usuario"
      description="Consulta los roles y accesos asociados a un usuario."
    >
      {!canRead ? (
        <div className="access-page__error" role="alert">
          {sessionStatus === "checking"
            ? "Comprobando permisos..."
            : "No tienes acceso a esta vista o permiso para consultar usuarios."}
        </div>
      ) : (
        <div className="access-page user-roles">
          <div className="user-roles__selection">
            <div className="user-roles__search">
              <UserSelector
                id="user-roles-selector"
                users={users}
                selectedUserId={selectedId}
                onChange={selectUser}
                search={{
                  inputRef: searchInputRef,
                  controlClassName: "access-toolbar user-roles__search-control",
                  value: query,
                  onChange: changeUserQuery,
                  onSelect: selectUser,
                  loading: autocompleteLoading,
                  error: searchStateMatchesQuery ? searchState.error : "",
                  onRetry: () => setSearchRetry((value) => value + 1),
                  minimumCharacters: USER_SEARCH_MINIMUM_CHARACTERS,
                  hasSelection: Boolean(selectedUser),
                  completed: searchStateMatchesQuery && searchState.completed,
                }}
              />
              {!selectedId && !query.trim() && (
                <p className="user-roles__search-hint">
                  Busca y selecciona un usuario para consultar sus roles.
                </p>
              )}
            </div>
            {selectedId && !current && !loadError && (
              <div
                className="access-page__state user-roles__selection-state"
                role="status"
              >
                Cargando perfil y roles...
              </div>
            )}
            {selectedId && loadError && (
              <div className="access-page__error" role="alert">
                <p>{loadError}</p>
                <button
                  type="button"
                  onClick={() => setReload((value) => value + 1)}
                >
                  Reintentar
                </button>
              </div>
            )}
            {current && <UserRolesIdentity user={current.user} />}
          </div>
          {current && (
            <>
              <div className="user-roles__layout">
                <section className="access-explorer user-roles__panel">
                  <h2>
                    Roles asignados{" "}
                    <span className="user-roles__count">
                      {current.assignments.length}
                    </span>
                  </h2>
                  {currentExtra?.loading && (
                    <p role="status">
                      Consultando información adicional de roles...
                    </p>
                  )}
                  {currentExtra?.warning && (
                    <p className="user-roles__notice" role="status">
                      {currentExtra.warning}
                    </p>
                  )}
                  {!canReadRoles && current.assignments.length > 0 && (
                    <p className="user-roles__notice">
                      El detalle del rol y su aplicación no está disponible con
                      tus permisos.
                    </p>
                  )}
                  {canReadRoles &&
                    !canReadApplications &&
                    current.assignments.length > 0 && (
                      <p className="user-roles__notice">
                        La aplicación no está disponible con tus permisos.
                      </p>
                    )}
                  {!current.assignments.length ? (
                    <div className="user-roles__empty">
                      <p>Este usuario no tiene roles asignados.</p>
                      <small>
                        Las asignaciones pueden administrarse desde Relaciones
                        RBAC.
                      </small>
                    </div>
                  ) : (
                    <div className="user-roles__cards">
                      {current.assignments.map((assignment) => {
                        const role = currentExtra?.roles[assignment.role_id];
                        const applicationId =
                          role?.applicationId ?? role?.application_id;
                        const application = canReadApplications
                          ? currentExtra?.applications[applicationId]
                          : null;
                        return (
                          <article
                            className="user-roles__card"
                            key={assignment.id}
                          >
                            <span className="user-roles__icon">
                              <Shield size={25} aria-hidden="true" />
                            </span>
                            <div className="user-roles__card-content">
                              <h3>
                                {role?.external_name ??
                                  assignment.role_name ??
                                  assignment.role_id}
                              </h3>
                              <Status
                                active={assignment.active}
                                subject="Asignación"
                              />
                              {application?.name && (
                                <p>Aplicación: {application.name}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              className="catalog-secondary"
                              disabled={
                                canReadRoles &&
                                (!currentExtra || currentExtra.loading)
                              }
                              onClick={() => openDetail(assignment)}
                            >
                              <Eye size={16} aria-hidden="true" /> Ver detalle
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
                <aside className="access-explorer user-roles__panel user-roles__related">
                  <h2>Accesos relacionados</h2>
                  {canSeeTree && (
                    <Link to={TREE_PATH} state={{ userId: selectedId }}>
                      <Network size={18} aria-hidden="true" /> Ver árbol de
                      acceso
                    </Link>
                  )}
                  {canManage && (
                    <Link to={RELATIONS_PATH} state={{ userId: selectedId }}>
                      <ExternalLink size={18} aria-hidden="true" /> Gestionar
                      asignaciones
                    </Link>
                  )}
                  {!canSeeTree && !canManage && (
                    <p>
                      No hay accesos relacionados disponibles con tus permisos.
                    </p>
                  )}
                  <p>
                    Los cambios de roles se administran desde Relaciones RBAC.
                  </p>
                </aside>
              </div>
            </>
          )}
          {detail &&
            detail.canReadRoles === canReadRoles &&
            detail.canReadApplications === canReadApplications && (
              <CatalogModal
                isOpen
                mode="view"
                catalogType="roles"
                record={detail.record}
                resolveIdentifiers={false}
                onClose={() => setDetail(null)}
              />
            )}
        </div>
      )}
    </PageContainer>
  );
}
