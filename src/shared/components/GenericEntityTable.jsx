import { getAdministrationTableColumns } from "../../modules/administration/config/administrationTableColumns";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config";
import {
  formatTableColumnValue,
  normalizeTableColumns,
} from "../utils/normalizeTableColumns";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export default function GenericEntityTable({
  data = [],
  entityType,
  columnConfig = {},
}) {
  const rows = Array.isArray(data) ? data.filter(isRecord) : [];
  const administrationConfig = getAdministrationTableColumns(entityType);
  const defaultTableConfig = getDefaultTableColumnConfig(entityType) ?? {};
  const config = {
    ...administrationConfig,
    ...defaultTableConfig,
    ...columnConfig,
    labels: {
      ...administrationConfig.labels,
      ...defaultTableConfig.labels,
      ...columnConfig.labels,
    },
    foreignKeys: [
      ...(administrationConfig.foreignKeys ?? []),
      ...(defaultTableConfig.foreignKeys ?? []),
      ...(columnConfig.foreignKeys ?? []),
    ],
    dateColumns: [
      ...(administrationConfig.dateColumns ?? []),
      ...(defaultTableConfig.dateColumns ?? []),
      ...(columnConfig.dateColumns ?? []),
    ],
    formatters: {
      ...administrationConfig.formatters,
      ...defaultTableConfig.formatters,
      ...columnConfig.formatters,
    },
    order:
      columnConfig.order ??
      defaultTableConfig.order ??
      administrationConfig.order,
  };
  const columns = normalizeTableColumns(rows, config);
  const hasData = rows.length > 0 && columns.length > 0;

  return (
    <div className="table-container generic-entity-table">
      {!hasData ? (
        <div className="empty-state" role="status">
          <strong>Sin datos para mostrar</strong>
          <span>El contenido aparecerá aquí cuando esté disponible.</span>
        </div>
      ) : (
        <table aria-label="Datos de entidades">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id ?? rowIndex}>
                {columns.map((column) => (
                  <td key={column.key}>
                    {formatTableColumnValue(row[column.key], column)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
