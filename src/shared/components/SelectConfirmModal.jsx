import { useEffect, useRef, useState } from "react";
import ConfirmFormModal from "./ConfirmFormModal";

export default function SelectConfirmModal({
  title,
  information,
  warning,
  label,
  options,
  currentId,
  optionLabel,
  saving,
  onClose,
  onSubmit,
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const selectRef = useRef(null);
  const valid =
    value !== "" &&
    value !== String(currentId) &&
    options.some((option) => String(option.id) === value);

  useEffect(() => {
    selectRef.current?.focus();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!valid || saving) return;
    setError("");
    try {
      await onSubmit(value);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <ConfirmFormModal title={title} information={information} warning={warning}
      saving={saving} onClose={onClose} onSubmit={handleSubmit}
      canSubmit={valid} error={error}>
          <div className="form-group">
            <label htmlFor="select-confirm-value">{label}</label>
            <select
              ref={selectRef}
              id="select-confirm-value"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={saving}
            >
              <option value="">Seleccione...</option>
              {options.map((option) => (
                <option
                  key={option.id}
                  value={option.id}
                  disabled={String(option.id) === String(currentId)}
                >
                  {optionLabel(option)}
                </option>
              ))}
            </select>
            {options.length === 0 && (
              <span role="status">No hay permisos disponibles.</span>
            )}
          </div>
    </ConfirmFormModal>
  );
}
