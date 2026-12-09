import EntityPage from "../../../shared/components/EntityPage";
import { MODULE_TABS } from "../config/administrationTabs";

export default function ModulesPage() {
  return (
    <EntityPage
      title="Módulos"
      description="Administración de módulos registrados en las aplicaciones."
      tabs={MODULE_TABS}
      catalogType="modules"
    />
  );
}
