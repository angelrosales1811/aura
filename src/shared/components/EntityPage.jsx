import { useId, useState } from "react";

import EntityDiagram from "./EntityDiagram";
import GenericEntityTable from "./GenericEntityTable";
import PageTabs from "./PageTabs";
import RelationCards from "./RelationCards";
import PageContainer from "../pages/PageContainer";
import CatalogPage from "../../modules/administration/components/CatalogPage";

function renderTabContent(tab, catalogType) {
  if (!tab) {
    return (
      <div className="empty-state" role="status">
        <strong>No hay secciones configuradas</strong>
      </div>
    );
  }

  switch (tab.view) {
    case "table":
      return catalogType
        ? <CatalogPage catalogType={catalogType} />
        : <GenericEntityTable data={[]} />;
    case "relations":
      return <RelationCards items={[]} />;
    case "diagram":
      return <EntityDiagram />;
    default:
      return (
        <div className="empty-state" role="status">
          <strong>{tab.label}</strong>
          <span>Esta sección se habilitará en una fase futura.</span>
        </div>
      );
  }
}

export default function EntityPage({ title, description, tabs = [], catalogType }) {
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id ?? "");
  const tabIdPrefix = useId();
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  return (
    <PageContainer
      title={title}
      description={description}
      tabs={
        <PageTabs
          tabs={tabs}
          activeTab={activeTab?.id ?? ""}
          onChange={setActiveTabId}
          idPrefix={tabIdPrefix}
        />
      }
    >
      <section
        id={`${tabIdPrefix}-panel`}
        className="entity-page__panel"
        role="tabpanel"
        aria-labelledby={
          activeTab ? `${tabIdPrefix}-tab-${activeTab.id}` : undefined
        }
      >
        {renderTabContent(activeTab, catalogType)}
      </section>
    </PageContainer>
  );
}
