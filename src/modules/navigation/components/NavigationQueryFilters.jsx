import { BrushCleaning, Send } from "lucide-react";
import DateRangeFilter from "../../../shared/components/DateRangeFilter";
import DateRangePresets from "../../../shared/components/DateRangePresets";
import { userOptionLabel } from "../../users/components/UserSelector";
import "./NavigationQueryFilters.css";

export default function NavigationQueryFilters({
  userId,
  onUserChange,
  users,
  dates,
  dateError,
  onDatesChange,
  onPreset,
  onClear,
  onSubmit,
  loading,
}) {
  return (
    <form
      className={`catalog-toolbar catalog-controls-panel__filters navigation-query ${userId ? "navigation-query--ready" : ""}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (userId && !dateError && !loading) onSubmit();
      }}
    >
      <label className="catalog-toolbar__control">
        <span>Usuario</span>
        <select
          className="catalog-toolbar__field"
          value={userId}
          onChange={(event) => onUserChange(event.target.value)}
        >
          <option value="">Seleccione un usuario...</option>
          <option value="__all__">TODOS</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {userOptionLabel(user)}
            </option>
          ))}
        </select>
      </label>
      {userId && (
        <>
          <DateRangeFilter
            {...dates}
            onChange={onDatesChange}
            error={dateError}
          />
          <DateRangePresets
            disabled={loading}
            excludedDays={[30]}
            onSelect={onPreset}
          />
          <div className="catalog-toolbar__actions">
            <button
              type="button"
              className="catalog-refresh catalog-controls-panel__clear tooltip catalog-icon-action"
              data-tooltip="Limpiar filtros"
              aria-label="Limpiar filtros"
              onClick={onClear}
            >
              <BrushCleaning size={16} aria-hidden="true" />
            </button>
            <button
              type="submit"
              className="catalog-refresh catalog-controls-panel__send tooltip catalog-icon-action"
              data-tooltip="Enviar"
              aria-label="Enviar consulta"
              disabled={loading || Boolean(dateError)}
            >
              <Send size={16} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </form>
  );
}
