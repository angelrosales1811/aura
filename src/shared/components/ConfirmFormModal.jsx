import ModalBackdrop from "./ModalBackdrop";

export default function ConfirmFormModal({
  title,
  information,
  warning,
  saving,
  onClose,
  onSubmit,
  canSubmit,
  error,
  submitLabel = "Guardar cambios",
  submittingLabel = "Guardando...",
  submitClassName = "catalog-primary",
  children,
}) {
  return (
    <ModalBackdrop>
      <section className="modal catalog-modal catalog-modal--sm catalog-modal--compact"
        role="dialog" aria-modal="true" aria-labelledby="confirm-form-title">
        <h2 id="confirm-form-title">{title}</h2>
        <hr className="double" />
        <div className="form-group catalog-view-field">
          <span className="catalog-view-label">Información</span>
          <div>{information}</div>
        </div>
        <br />
        {warning && <p className="catalog-warning">{warning}</p>}
        <form className="catalog-form catalog-form--columns-1" onSubmit={onSubmit}>
          {children}
          {error && <div className="catalog-error" role="alert">{error}</div>}
          <div className="catalog-modal__actions">
            <button type="button" className="catalog-secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className={submitClassName} disabled={!canSubmit || saving}>
              {saving ? submittingLabel : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </ModalBackdrop>
  );
}
