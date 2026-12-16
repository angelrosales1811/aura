import PageContainer from "../../../shared/pages/PageContainer";
import CatalogPage from "../../administration/components/CatalogPage";

export default function Menus() {
  return (
    <PageContainer title="Menús">
      <CatalogPage catalogType="menus" />
    </PageContainer>
  );
}
