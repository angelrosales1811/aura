import { useEffect, useRef, useState } from "react";
import IconRenderer from "./IconRenderer";
import { useSnackbar } from "./Snackbar";

export function useClipboardCopy() {
  const [copiedTarget, setCopiedTarget] = useState("");
  const snackbar = useSnackbar();

  useEffect(() => {
    if (!copiedTarget) return undefined;
    const timeoutId = window.setTimeout(() => setCopiedTarget(""), 1500);
    return () => window.clearTimeout(timeoutId);
  }, [copiedTarget]);

  const copyValue = async (value, target) => {
    if (!value || value === "—") return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(String(value));
      setCopiedTarget(target);
    } catch {
      snackbar.error(
        "No se pudo copiar",
        "Permita el acceso al portapapeles e intente nuevamente.",
      );
    }
  };

  return { copiedTarget, copyValue };
}

export function ViewValue({ value, copyTarget, copied, onCopy }) {
  const valueRef = useRef(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const element = valueRef.current;
    if (!element) return undefined;

    const updateTruncation = () => {
      setTruncated(element.scrollWidth > element.clientWidth);
    };
    updateTruncation();

    const observer = new ResizeObserver(updateTruncation);
    observer.observe(element);
    return () => observer.disconnect();
  }, [value]);

  const displayValue = value ?? "—";

  return (
    <div className="catalog-view-value-row">
      <div
        ref={valueRef}
        className="catalog-view-value"
        title={truncated ? String(displayValue) : undefined}
      >
        {displayValue}
      </div>
      {truncated && (
        <div className="catalog-copy-actions">
          <button
            type="button"
            className="catalog-copy-button"
            onClick={() => onCopy(displayValue, copyTarget)}
            title="Copiar contenido completo"
            aria-label="Copiar contenido completo"
          >
            <IconRenderer
              name={copied ? "check" : "copy"}
              size={14}
              aria-hidden="true"
            />
          </button>
        </div>
      )}
    </div>
  );
}

export function IdentifierValue({
  name,
  id,
  entityLabel,
  valueLabel = "nombre",
  copyKey,
  copiedTarget,
  onCopy,
}) {
  const entity = entityLabel?.toLowerCase() ?? "elemento";
  const idTarget = `${copyKey}:id`;
  const nameTarget = `${copyKey}:name`;

  return (
    <div className="catalog-view-value-row">
      <div className="catalog-view-value" title={String(id ?? "")}>
        {name}
      </div>
      <div className="catalog-copy-actions">
        <button
          type="button"
          className="catalog-copy-button"
          onClick={() => onCopy(id, idTarget)}
          title={`Copiar ID de ${entity}`}
          aria-label={`Copiar ID de ${entity}`}
        >
          <IconRenderer
            name={copiedTarget === idTarget ? "check" : "hash"}
            size={14}
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          className="catalog-copy-button"
          onClick={() => onCopy(name, nameTarget)}
          title={`Copiar ${valueLabel} de ${entity}`}
          aria-label={`Copiar ${valueLabel} de ${entity}`}
        >
          <IconRenderer
            name={copiedTarget === nameTarget ? "check" : "copy"}
            size={14}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
