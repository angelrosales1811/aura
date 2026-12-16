import PageContainer from "../../../shared/pages/PageContainer";
import CatalogPage from "../../administration/components/CatalogPage";

export default function UsersPage() {
  return (
    <PageContainer title="Usuarios">
      <CatalogPage catalogType="users" />
    </PageContainer>
  );
}
