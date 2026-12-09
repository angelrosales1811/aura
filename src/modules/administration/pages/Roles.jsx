import EntityPage from "../../../shared/components/EntityPage";
import { ROLE_TABS } from "../config/administrationTabs";

export default function RolesPage() {
  return (
    <EntityPage
      title="Roles"
      description="Administración de roles y asignaciones de acceso."
      tabs={ROLE_TABS}
      catalogType="roles"
    />
  );
}
