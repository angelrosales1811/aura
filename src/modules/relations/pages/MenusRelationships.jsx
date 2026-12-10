import { useId, useState } from "react";
import PageContainer from "../../../shared/pages/PageContainer";
import PageTabs from "../../../shared/components/PageTabs";
import RelationCatalog from "../../../shared/components/RelationCatalog";
import { useSnackbar } from "../../../shared/components/Snackbar";
import { catalogServices } from "../../administration/services/catalogServices";
import { apiRequest, normalizeCollection } from "../../../services/http/apiClient";
import { menuElementsService, roleMenusService } from "../services/relationServices";
import { useAsyncOptions } from "../hooks/useAsyncOptions";

const TABS = [
  { id: "role-menus", label: "Rol → Menús" },
  { id: "menu-elements", label: "Menú → Elementos" },
];

const ROLE_MENU_LOOKUPS = {
  roles: () => catalogServices.roles.getAll({ includeInactive: "true" }),
  menus: () => apiRequest("/navigation/menus?includeInactive=true").then(normalizeCollection),
};

const MENU_ITEM_LOOKUPS = {
  menus: () => apiRequest("/navigation/menus?includeInactive=true").then(normalizeCollection),
  menuItems: () => apiRequest("/navigation/menu-items?includeInactive=true").then(normalizeCollection),
};

function RoleMenusCatalog() {
  const snackbar = useSnackbar();
  const { options, loading } = useAsyncOptions(
    ROLE_MENU_LOOKUPS,
    (error) => snackbar.error("No se pudieron cargar roles y menús", error.message),
  );

  return (
    <RelationCatalog
      relationType="role-menus"
      parentLabel="Rol"
      parentOptions={options.roles ?? []}
      parentOptionsLoading={loading}
      service={roleMenusService}
      options={{ menus: options.menus ?? [] }}
    />
  );
}

function MenuElementsCatalog() {
  const snackbar = useSnackbar();
  const { options, loading } = useAsyncOptions(
    MENU_ITEM_LOOKUPS,
    (error) => snackbar.error("No se pudieron cargar menús y elementos", error.message),
  );

  return (
    <RelationCatalog
      relationType="menu-elements"
      parentLabel="Menú"
      parentOptions={options.menus ?? []}
      parentOptionsLoading={loading}
      service={menuElementsService}
      options={{ menuItems: options.menuItems ?? [] }}
      enableReplace
    />
  );
}

const TAB_CONTENT = {
  "role-menus": RoleMenusCatalog,
  "menu-elements": MenuElementsCatalog,
};

export default function MenusRelationships() {
  const idPrefix = useId();
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const [mountedTabs, setMountedTabs] = useState(() => new Set([TABS[0].id]));
  const selectedTab = TABS.find((tab) => tab.id === activeTab) ?? TABS[0];

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setMountedTabs((current) => new Set(current).add(tabId));
  };

  return (
    <PageContainer
      title="Relaciones de Menús"
      description="Administra las asociaciones de menús con roles y elementos."
      tabs={
        <PageTabs
          tabs={TABS}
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
        {TABS.map((tab) => {
          if (!mountedTabs.has(tab.id)) return null;
          const TabContent = TAB_CONTENT[tab.id];
          return (
            <div key={tab.id} hidden={tab.id !== activeTab}>
              <TabContent />
            </div>
          );
        })}
      </div>
    </PageContainer>
  );
}
