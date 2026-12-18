import PageTabs from "../components/PageTabs";

export default function PageContainer({ title, description, tabs, breadcrumb, children }) {
  const tabsContent = Array.isArray(tabs) ? <PageTabs tabs={tabs} /> : tabs;
  const hasTabs = Array.isArray(tabs) ? tabs.length > 0 : Boolean(tabs);

  return (
    <section className="page-container">
      {breadcrumb}
      {(title || description) && (
        <header className="page-container__header">
          {title && <h1 className="page-container__title">{title}</h1>}
          {description && (
            <p className="page-container__description">{description}</p>
          )}
        </header>
      )}

      {hasTabs && <div className="page-container__tabs">{tabsContent}</div>}

      {children != null && (
        <div className="page-container__content">{children}</div>
      )}
    </section>
  );
}
