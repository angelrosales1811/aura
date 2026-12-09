import { useEffect, useRef } from "react";

export default function StatusConfirmModal({
  isOpen,
  record,
  label,
  saving,
  onClose,
  onConfirm,
}) {
  const confirmRef = useRef(null);
  const active = record?.active === true;

  useEffect(() => {
    confirmRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal catalog-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="status-confirm-title">
        <h2 id="status-confirm-title">{active ? `Desactivar ${label}` : `Reactivar ${label}`}</h2>
        <p>
          <strong>{record.external_name ?? record.name ?? record.internal_name ?? record.code ?? record.id}</strong>
        </p>
        <p>Estado actual: <strong>{active ? "Activo" : "Inactivo"}</strong></p>
        <p>Estado solicitado: <strong>{active ? "Inactivo" : "Activo"}</strong></p>
        <p className="catalog-warning">Esta accion cambia el estado logico y puede afectar permisos, relaciones o RBAC.</p>
        <div className="catalog-modal__actions">
          <button type="button" className="catalog-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
          <button ref={confirmRef} type="button" className={active ? "catalog-danger" : "catalog-primary"} onClick={onConfirm} disabled={saving}>
            {saving ? "Procesando..." : active ? "Confirmar desactivacion" : "Confirmar reactivacion"}
          </button>
        </div>
      </section>
    </div>
  );
}
