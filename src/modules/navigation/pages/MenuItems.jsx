import PageContainer from "../../../shared/pages/PageContainer";
import CatalogPage from "../../administration/components/CatalogPage";

export default function MenuItems() {
  return (
    <PageContainer title="Elementos de Menú">
      <CatalogPage catalogType="menu-items" />
    </PageContainer>
  );
}
