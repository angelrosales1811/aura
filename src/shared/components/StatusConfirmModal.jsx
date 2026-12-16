import { useEffect, useRef } from "react";
import { formatInputLabel } from "../utils/formatInputLabel";

export default function StatusConfirmModal({
  isOpen,
  record,
  label,
  nameFields,
  statusField,
  deactivationWarning,
  saving,
  onClose,
  onConfirm,
}) {
  const confirmRef = useRef(null);
  const active = record?.active === true;
  const isAdministration = !Array.isArray(nameFields);
  const isRelationDeactivation = active && !isAdministration;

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
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className={`modal catalog-modal catalog-modal--sm catalog-confirm-modal${isAdministration ? " catalog-confirm-modal--administration" : ""}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="status-confirm-title"
      >
        <h2 id="status-confirm-title">
          {isRelationDeactivation
            ? "Desactivar"
            : `${active ? "Desactivar" : "Reactivar"} ${label}`}
        </h2>
        <hr className="double" />
        <div className="catalog-confirm-fields">
          {isRelationDeactivation ? (
            <>
              <label className="form-group">
                <span>ID de la Relación</span>
                <input value={record.id ?? "—"} readOnly />
              </label>
              <label className="form-group">
                <span>Relación</span>
                <input
                  value={nameFields
                    .map((field) => record[field] ?? "—")
                    .join(" - ")}
                  readOnly
                />
              </label>
            </>
          ) : (
            <div className="form-group catalog-view-field">
              <span className="catalog-view-label">
                {isAdministration ? formatInputLabel(label) : label}
              </span>
              <div className="catalog-view-value">
                {record.external_name ??
                  record.email ??
                  record.name ??
                  record.internal_name ??
                  record.code ??
                  record.id}
              </div>
            </div>
          )}
          {active && statusField && (
            <div className="form-group catalog-view-field">
              <span className="catalog-view-label">
                {formatInputLabel(statusField.label)}
              </span>
              <div className="catalog-view-value">
                {record[statusField.name] ?? "—"}
              </div>
            </div>
          )}
          {active && deactivationWarning && (
            <div className="catalog-warning" role="note">
              {deactivationWarning}
            </div>
          )}
          {!active && (
            <div className="form-group catalog-view-field">
              <span className="catalog-view-label">Información</span>
              <div className="catalog-warning">
                Esta accion cambia el estado logico y puede afectar permisos,
                relaciones o RBAC.
              </div>
            </div>
          )}
        </div>
        <hr className="double" />
        <div className="catalog-modal__actions">
          <button
            type="button"
            className="catalog-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={active ? "catalog-danger" : "catalog-primary"}
            onClick={onConfirm}
            disabled={saving}
          >
            {saving
              ? "Procesando..."
              : active
                ? "Confirmar desactivacion"
                : "Confirmar reactivacion"}
          </button>
        </div>
      </section>
    </div>
  );
}
