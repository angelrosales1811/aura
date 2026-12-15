import { useEffect, useRef, useState } from "react";
import { numberInputProps } from "../utils/numberInput";
import ConfirmFormModal from "./ConfirmFormModal";

export default function NumberConfirmModal({
  title,
  information,
  label,
  suggestion,
  validate,
  saving,
  onClose,
  onSubmit,
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const numeric = /^\d+$/.test(value) && Number.isSafeInteger(Number(value));
  const result = numeric ? validate(Number(value)) : {};
  const valid = numeric && !result.error;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!valid || saving) return;
    setError("");
    try {
      await onSubmit(Number(value), result.conflict);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <ConfirmFormModal
      title={title}
      information={information}
      // warning={result.conflict ? "El intercambio reemplaza el conjunto del menú; los cambios simultáneos podrían sobrescribirse." : undefined}
      saving={saving}
      onClose={onClose}
      onSubmit={handleSubmit}
      canSubmit={valid}
      error={error}
    >
      <div className="form-group">
        <label htmlFor="number-confirm-value">{label}</label>
        <input
          ref={inputRef}
          id="number-confirm-value"
          type="number"
          {...numberInputProps({ min: 0 })}
          value={value}
          placeholder={`Sugerido: ${suggestion}`}
          onChange={(event) => setValue(event.target.value)}
          disabled={saving}
        />
        {result.warning && (
          <span className="catalog-warning" role="status">
            {result.warning}
          </span>
        )}
        {result.error && (
          <span className="catalog-field-error" role="alert">
            {result.error}
          </span>
        )}
      </div>
    </ConfirmFormModal>
  );
}
