import { ChevronDown } from "lucide-react";
import { isAuditDateColumn } from "../utils/auditColumns";

export default function AuditFields({ columns, renderField }) {
  if (columns.length === 0) return null;

  return (
    <div className="catalog-audit">
      <hr className="catalog-audit__separator" />
      <details>
        <summary className="catalog-audit__summary">
          Campos de Auditoría
          <ChevronDown
            className="catalog-audit__icon"
            size={20}
            aria-hidden="true"
          />
        </summary>
        <div className="catalog-audit__grid">
          {columns.map((column) => (
            <div
              className={
                isAuditDateColumn(column.key) ? "catalog-audit__date" : ""
              }
              key={column.key}
            >
              {renderField(column)}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
