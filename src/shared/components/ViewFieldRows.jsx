export default function ViewFieldRows({ layout, renderField }) {
  return (
    <>
      {layout.firstRow.map(renderField)}
      {layout.rows.map((row) =>
        row.length === 1 && !layout.forceRows ? (
          renderField(row[0])
        ) : (
          <div
            className="catalog-view-grid__row"
            style={{ "--catalog-row-columns": row.length }}
            key={row[0].key}
          >
            {row.map(renderField)}
          </div>
        ),
      )}
    </>
  );
}
