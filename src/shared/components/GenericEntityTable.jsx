function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function formatColumnName(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .toUpperCase();
}

function formatCellValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export default function GenericEntityTable({ data = [] }) {
  const rows = Array.isArray(data) ? data.filter(isRecord) : [];
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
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
                <th key={column} scope="col">
                  {formatColumnName(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={row.id ?? rowIndex}>
                {columns.map((column) => (
                  <td key={column}>{formatCellValue(row[column])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
