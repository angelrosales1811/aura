import IconRenderer from "./IconRenderer";

export const DEFAULT_LUCIDE_ICON = "cog";

export function LucideIconValue({ value, iconOnly = false }) {
  const name = value || "";
  if (!name) return "—";
  if (iconOnly) {
    return (
      <span className="lucide-icon-value" title={name} aria-label={name}>
        <IconRenderer name={name} size={20} />
      </span>
    );
  }
  return (
    <span className="lucide-icon-value">
      <IconRenderer name={name} size={18} />
      <span>{name}</span>
    </span>
  );
}

export default function LucideIconInput({ value, onChange, allowEmpty = false, ...inputProps }) {
  return (
    <div className="lucide-icon-input">
      <span className="lucide-icon-input__preview" aria-hidden="true">
        {allowEmpty && !value ? "—" : <IconRenderer name={value || DEFAULT_LUCIDE_ICON} size={18} />}
      </span>
      <input
        {...inputProps}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={allowEmpty ? "" : DEFAULT_LUCIDE_ICON}
        autoComplete="off"
      />
    </div>
  );
}
