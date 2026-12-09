import EntityPage from "../../../shared/components/EntityPage";
import { APPLICATION_TABS } from "../config/administrationTabs";

export default function Applications() {
  return (
    <EntityPage
      title="Aplicaciones"
      description="Administración de aplicaciones IAM."
      tabs={APPLICATION_TABS}
      catalogType="applications"
    />
  );
}
