import EntityPage from "../../../shared/components/EntityPage";
import { RESOURCE_TABS } from "../config/administrationTabs";

export default function ResourcesPage() {
  return (
    <EntityPage
      title="Recursos"
      description="Administración de recursos protegidos por el sistema IAM."
      tabs={RESOURCE_TABS}
      catalogType="resources"
    />
  );
}
