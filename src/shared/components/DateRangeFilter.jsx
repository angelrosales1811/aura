import { todayUtcMinus6 } from "../utils/dateRange";

export default function DateRangeFilter({
  startDate,
  endDate,
  onChange,
  error,
}) {
  const today = todayUtcMinus6();

  return (
    <div className="catalog-date-range-filter">
      <div
        className="catalog-date-range"
        role="group"
        aria-label="Filtro de fechas UTC-6"
      >
        <label className="catalog-toolbar__control">
          <span>Fecha inicio</span>
          <input
            className="catalog-toolbar__field"
            type="date"
            value={startDate}
            max={today}
            onChange={(event) =>
              onChange({ startDate: event.target.value, endDate })
            }
          />
        </label>
        <label className="catalog-toolbar__control">
          <span>Fecha fin</span>
          <input
            className="catalog-toolbar__field"
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) =>
              onChange({ startDate, endDate: event.target.value })
            }
          />
        </label>
      </div>
      {error && (
        <div className="catalog-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
