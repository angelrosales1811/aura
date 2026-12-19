import { recentDateRange } from "../utils/dateRange";

const PRESETS = [
  { label: "Hoy", days: 1 },
  { label: "1 semana", days: 7 },
  { label: "1 mes", days: 30 },
];

export default function DateRangePresets({ onSelect, disabled = false, excludedDays = [] }) {
  return (
    <div className="catalog-date-presets" role="group" aria-label="Rangos de fecha rápidos">
      {PRESETS.filter(({ days }) => !excludedDays.includes(days)).map(({ label, days }) => (
        <button
          key={days}
          type="button"
          className="catalog-secondary catalog-date-presets__button"
          disabled={disabled}
          onClick={() => onSelect(recentDateRange(days))}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
