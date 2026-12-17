import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";

export default function CatalogSortHeader({ column, label, sorts, onSort }) {
  const index = sorts.findIndex((sort) => sort.column === column);
  const sort = sorts[index];
  return (
    <th
      scope="col"
      aria-sort={
        sort ? (sort.direction === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <button
        className={`catalog-sort ${sort ? "is-sorted" : ""}`}
        type="button"
        onClick={() => onSort(column)}
        title={
          sort
            ? `Prioridad ${index + 1}: ${sort.direction === "asc" ? "ascendente; pulsa para descendente" : "descendente; pulsa para desactivar"}`
            : "Sin orden; pulsa para ordenar ascendente"
        }
      >
        {label}
        {sort ? (
          <span className="catalog-sort__indicator" aria-hidden="true">
            {sort.direction === "asc" ? (
              <ArrowUp size={14} />
            ) : (
              <ArrowDown size={14} />
            )}
            <span>{index + 1}</span>
          </span>
        ) : (
          <ArrowDownUp
            className="catalog-sort__inactive"
            size={14}
            aria-hidden="true"
          />
        )}
      </button>
    </th>
  );
}
