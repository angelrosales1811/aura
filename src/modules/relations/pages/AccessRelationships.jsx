import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  apiRequest,
  normalizeCollection,
} from "../../../services/http/apiClient";
import PageTabs from "../../../shared/components/PageTabs";
import RelationCatalog from "../../../shared/components/RelationCatalog";
import { useSnackbar } from "../../../shared/components/Snackbar";
import PageContainer from "../../../shared/pages/PageContainer";
import {
  catalogServices,
  getRolesForApplication,
} from "../../administration/services/catalogServices";
import {
  moduleResourcesService,
  roleModulesService,
  rolePermissionsService,
  userRolesService,
} from "../services/relationServices";

const ACCESS_TABS = [
  { id: "user-roles", label: "Usuarios → Roles" },
  { id: "role-modules", label: "Rol → Módulos" },
  { id: "module-resources", label: "Módulos → Recursos" },
  { id: "role-permissions", label: "Rol → Recursos → Permisos" },
];

const LOOKUPS = {
  userRoles: {
    users: () => apiRequest("/users").then(normalizeCollection),
    roles: () => catalogServices.roles.getAll({ includeInactive: "true" }),
  },
  userRolesWithContext: {
    users: () => apiRequest("/users?includeInactive=true").then(normalizeCollection),
    roles: () => catalogServices.roles.getAll({ includeInactive: "true" }),
  },
  roleModules: {
    modules: () => catalogServices.modules.getAll({ includeInactive: "true" }),
  },
  rolePermissions: {
    applications: () =>
      catalogServices.applications.getAll({ includeInactive: "true" }),
    resources: () =>
      catalogServices.resources.getAll({ includeInactive: "true" }),
    permissions: () =>
      catalogServices.permissions.getAll({ includeInactive: "true" }),
  },
  moduleResources: {
    modules: () => catalogServices.modules.getAll({ includeInactive: "true" }),
    resources: () =>
      catalogServices.resources.getAll({ includeInactive: "true" }),
  },
};

function useRelationLookups(lookups, errorTitle) {
  const [options, setOptions] = useState({});
  const [loading, setLoading] = useState(true);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;

  useEffect(() => {
    let active = true;
    Promise.all(
      Object.entries(lookups).map(async ([key, load]) => [key, await load()]),
    )
      .then((entries) => {
        if (active) setOptions(Object.fromEntries(entries));
      })
      .catch((error) => {
        if (active) snackbarRef.current.error(errorTitle, error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [errorTitle, lookups]);

  return { options, loading };
}

function UserRolesCatalog({ initialUserId }) {
  const { options, loading } = useRelationLookups(
    initialUserId ? LOOKUPS.userRolesWithContext : LOOKUPS.userRoles,
    "No se pudieron cargar usuarios y roles",
  );
  return (
    <RelationCatalog
      relationType="user-roles"
      parentLabel="Usuario"
      parentOptions={options.users ?? []}
      parentOptionsLoading={loading}
      service={userRolesService}
      options={{ roles: options.roles ?? [] }}
      initialParentId={initialUserId}
    />
  );
}

function RoleModulesCatalog() {
  const { options, loading } = useRelationLookups(
    LOOKUPS.roleModules,
    "No se pudieron cargar roles y módulos",
  );
  return (
    <RelationCatalog
      relationType="role-modules"
      parentLabel="Rol"
      parentOptions={[]}
      parentOptionsLoading={loading}
      loadParentOptions={getRolesForApplication}
      service={roleModulesService}
      options={{ modules: options.modules ?? [] }}
    />
  );
}

function RolePermissionsCatalog() {
  const { options, loading } = useRelationLookups(
    LOOKUPS.rolePermissions,
    "No se pudieron cargar opciones de permisos",
  );
  return (
    <RelationCatalog
      relationType="role-permissions"
      parentLabel="Rol"
      parentOptions={[]}
      parentOptionsLoading={loading}
      loadParentOptions={getRolesForApplication}
      service={rolePermissionsService}
      options={{
        applications: options.applications ?? [],
        resources: options.resources ?? [],
        permissions: options.permissions ?? [],
      }}
    />
  );
}

function ModuleResourcesCatalog() {
  const { options, loading } = useRelationLookups(
    LOOKUPS.moduleResources,
    "No se pudieron cargar módulos y recursos",
  );
  return (
    <RelationCatalog
      relationType="module-resources"
      parentLabel="Módulo"
      parentOptions={options.modules ?? []}
      parentOptionsLoading={loading}
      service={moduleResourcesService}
      options={{ resources: options.resources ?? [] }}
    />
  );
}

const TAB_CONTENT = {
  "user-roles": UserRolesCatalog,
  "role-modules": RoleModulesCatalog,
  "role-permissions": RolePermissionsCatalog,
  "module-resources": ModuleResourcesCatalog,
};

export default function AccessRelationships() {
  const { state } = useLocation();
  const idPrefix = useId();
  const [activeTab, setActiveTab] = useState(ACCESS_TABS[0].id);
  const [mountedTabs, setMountedTabs] = useState(
    () => new Set([ACCESS_TABS[0].id]),
  );
  const selectedTab =
    ACCESS_TABS.find((tab) => tab.id === activeTab) ?? ACCESS_TABS[0];

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setMountedTabs((current) => new Set(current).add(tabId));
  };

  return (
    <PageContainer
      title="Relaciones de Accesos"
      description="Administra las asociaciones de Roles, Módulos, Recursos y Permisos."
      tabs={
        <PageTabs
          tabs={ACCESS_TABS}
          activeTab={activeTab}
          onChange={selectTab}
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
        {ACCESS_TABS.map((tab) => {
          if (!mountedTabs.has(tab.id)) return null;
          const TabContent = TAB_CONTENT[tab.id];
          return (
            <div key={tab.id} hidden={tab.id !== activeTab}>
              <TabContent initialUserId={tab.id === "user-roles" ? state?.userId : undefined} />
            </div>
          );
        })}
      </div>
    </PageContainer>
  );
}
