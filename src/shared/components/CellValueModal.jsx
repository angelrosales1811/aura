import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { useSnackbar } from "./Snackbar";

function fullValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString();
    }
    return value;
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function copyValue(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString();
    }
    return value;
  }
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

const catalogNames = {
  applications: "Applications",
  roles: "Roles",
  modules: "Modules",
  resources: "Resources",
  permissions: "Permissions",
};

export default function CellValueModal({
  isOpen,
  catalogType,
  column,
  value,
  onClose,
}) {
  const dialogRef = useRef(null);
  const copyRef = useRef(null);
  const [copyMessage, setCopyMessage] = useState("");
  const [copyError, setCopyError] = useState(false);
  const snackbar = useSnackbar();

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    copyRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    setCopyMessage("");
    setCopyError(false);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(copyValue(value));
      setCopyMessage("Copiado al portapapeles");
      snackbar.success("Valor copiado", "El valor completo se copió al portapapeles.");
    } catch {
      setCopyError(true);
      setCopyMessage("No fue posible copiar. Seleccione el texto manualmente.");
      snackbar.error("No se pudo copiar", "Permita el portapapeles o seleccione el texto manualmente.");
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="modal catalog-cell-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-cell-modal-title"
      >
        <h2 id="catalog-cell-modal-title">Valor completo</h2>
        <dl className="catalog-cell-modal__metadata">
          <div>
            <dt>Catalogo</dt>
            <dd>{catalogNames[catalogType] ?? catalogType}</dd>
          </div>
          <div>
            <dt>Campo</dt>
            <dd>{column}</dd>
          </div>
        </dl>
        <pre className="catalog-cell-modal__value" tabIndex="0">{fullValue(value)}</pre>
        {copyMessage && (
          <div className={copyError ? "catalog-error" : "catalog-message"} role="status">
            {copyMessage}
          </div>
        )}
        <div className="catalog-modal__actions">
          <button ref={copyRef} type="button" className="catalog-primary" onClick={handleCopy}>
            <Copy size={16} aria-hidden="true" />
            Copiar
          </button>
          <button type="button" className="catalog-secondary" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </section>
    </div>
  );
}
