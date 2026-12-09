import EntityPage from "../../../shared/components/EntityPage";
import { PERMISSION_TABS } from "../config/administrationTabs";

export default function PermissionsPage() {
  return (
    <EntityPage
      title="Permisos"
      description="Administración de permisos asociados a los recursos del sistema."
      tabs={PERMISSION_TABS}
      catalogType="permissions"
    />
  );
}
