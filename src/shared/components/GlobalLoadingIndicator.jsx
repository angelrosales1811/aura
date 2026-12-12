import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  getPendingRequestCount,
  subscribeToPendingRequests,
} from "../../services/http/requestTracker";

export default function GlobalLoadingIndicator() {
  const pendingRequests = useSyncExternalStore(
    subscribeToPendingRequests,
    getPendingRequestCount,
    getPendingRequestCount,
  );

  useEffect(() => {
    if (pendingRequests === 0) return undefined;

    const appRoot = document.getElementById("root");
    const previousOverflow = document.body.style.overflow;
    const previousInert = appRoot?.inert ?? false;

    document.body.style.overflow = "hidden";
    if (appRoot) appRoot.inert = true;

    return () => {
      document.body.style.overflow = previousOverflow;
      if (appRoot) appRoot.inert = previousInert;
    };
  }, [pendingRequests]);

  if (pendingRequests === 0) return null;

  const requestLabel =
    pendingRequests === 1
      ? "Consultando información..."
      : `Consultando ${pendingRequests} solicitudes...`;

  return createPortal(
    <div
      className="global-loading"
      role="status"
      aria-live="polite"
      aria-label={requestLabel}
      aria-busy="true"
    >
      <div className="global-loading__panel">
        <span className="global-loading__spinner" aria-hidden="true" />
        <div className="global-loading__content">
          <span>{requestLabel}</span>
          <span className="global-loading__progress" aria-hidden="true">
            <span />
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
