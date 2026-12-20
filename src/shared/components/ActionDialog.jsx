import { useEffect, useRef } from "react";
import ModalBackdrop from "./ModalBackdrop";

export default function ActionDialog({
  title,
  message,
  onConfirm,
  onCancel,
  confirmLabel = "Aceptar",
  disabled = false,
}) {
  const confirmRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    confirmRef.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <ModalBackdrop>
      <section
        className="modal catalog-modal catalog-modal--sm catalog-modal--compact"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="action-dialog-title"
        aria-describedby="action-dialog-message"
      >
        <h2 id="action-dialog-title">{title}</h2>
        <hr className="double" />
        <p id="action-dialog-message">{message}</p>
        <div className="catalog-modal__actions">
          {onCancel && (
            <button type="button" className="catalog-secondary" onClick={onCancel} disabled={disabled}>
              Cancelar
            </button>
          )}
          <button ref={confirmRef} type="button" className="catalog-primary" onClick={onConfirm} disabled={disabled}>
            {confirmLabel}
          </button>
        </div>
      </section>
    </ModalBackdrop>
  );
}
