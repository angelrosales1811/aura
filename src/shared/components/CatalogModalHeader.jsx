import { ViewValue } from "./ViewValue";

export default function CatalogModalHeader({
  title,
  titleId,
  record,
  copiedTarget,
  onCopy,
  statusLabel,
}) {
  const hasId = record && Object.prototype.hasOwnProperty.call(record, "id");
  const hasStatus =
    record && Object.prototype.hasOwnProperty.call(record, "active");
  const active = record?.active;

  return (
    <header className="catalog-modal__header">
      <h2 id={titleId}>{title}</h2>
      {(hasId || hasStatus) && (
        <div className="catalog-modal__header-info">
          {hasId && (
            <div className="catalog-modal__header-id">
              <span>ID:</span>
              <ViewValue
                value={record.id ?? "—"}
                copyTarget="id:value"
                copied={copiedTarget === "id:value"}
                onCopy={onCopy}
              />
            </div>
          )}
          {hasStatus && (
            <>
              <span
                className={`catalog-status${
                  active == null
                    ? ""
                    : active
                      ? " catalog-status--active"
                      : " catalog-status--inactive"
                }`}
                aria-label={`Status: ${active == null ? "Sin información" : active ? "Activo" : "Inactivo"}`}
              >
                {active == null ? "—" : active ? "Activo" : "Inactivo"}
              </span>
            </>
          )}
        </div>
      )}
    </header>
  );
}
