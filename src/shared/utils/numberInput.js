export function numberInputProps(fieldConfig = {}) {
  if (fieldConfig.min === undefined) return {};
  return {
    min: fieldConfig.min,
    step: 1,
    inputMode: "numeric",
    onKeyDown: (event) => {
      if (fieldConfig.min >= 0 && ["-", "+", "e", "E", "."].includes(event.key)) {
        event.preventDefault();
      }
    },
  };
}

export function parseNumberInput(rawValue, fieldConfig = {}) {
  if (rawValue === "") return "";
  const parsed = Number(rawValue);
  if (Number.isNaN(parsed)) return "";
  if (fieldConfig.min === undefined) return parsed;
  return Math.max(fieldConfig.min, Math.trunc(parsed));
}

export function validateNumberValue(value, fieldConfig = {}) {
  if (fieldConfig.min === undefined || value === "" || value == null) {
    return null;
  }
  if (!Number.isInteger(Number(value)) || Number(value) < fieldConfig.min) {
    return `Debe ser un numero entero mayor o igual a ${fieldConfig.min}.`;
  }
  return null;
}
