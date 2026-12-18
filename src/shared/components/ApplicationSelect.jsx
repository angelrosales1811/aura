import { getApplicationOptionLabel } from "../utils/filterOptionsByApplication";

export default function ApplicationSelect({
  applications = [],
  value,
  onChange,
  loading = false,
  allValue,
}) {
  return (
    <label className="catalog-toolbar__control catalog-toolbar__application">
      <span>Aplicación</span>
      <select
        className="catalog-toolbar__field"
        value={value}
        onChange={onChange}
        disabled={loading}
      >
        <option value="">Seleccione una aplicación...</option>
        {allValue !== undefined && <option value={allValue}>TODAS</option>}
        {applications.map((application) => (
          <option key={application.id} value={application.id}>
            {getApplicationOptionLabel(application)}
          </option>
        ))}
      </select>
    </label>
  );
}
