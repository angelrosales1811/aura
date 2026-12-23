import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { SESSION_TIMEOUT } from "../../../config/sessionTimeout";
import { useAuthStore } from "../../../services/auth/authStore";
import {
  createIdleSessionMonitor,
  IDLE_ACTIVITY_KEY,
} from "../../../services/auth/idleSession";
import { useMenuStore } from "../../../services/menu/menuStore";
import ActionDialog from "../../../shared/components/ActionDialog";
import { useSnackbar } from "../../../shared/components/Snackbar";
import { logout as logoutApi } from "../authService";
import "./IdleSessionGuard.css";

const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "touchstart",
];

export default function IdleSessionGuard() {
  const token = useAuthStore((state) => state.token);
  const hasToken = Boolean(token);
  const navigate = useNavigate();
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  const monitorRef = useRef(null);
  const [remaining, setRemaining] = useState(null);
  snackbarRef.current = snackbar;

  useEffect(() => {
    if (!hasToken) {
      setRemaining(null);
      return undefined;
    }

    let storage;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }

    const closeLocalSession = () => {
      useAuthStore.getState().logout();
      useMenuStore.getState().clearMenus();
      navigate("/", { replace: true });
    };
    const monitor = createIdleSessionMonitor({
      storage,
      onChange: (value) => setRemaining(value),
      onStorageError: () => {
        snackbarRef.current.warning(
          "Control de inactividad limitado",
          "No se pudo guardar la actividad entre recargas o pestañas.",
          { duration: null },
        );
      },
      onExpire: () => {
        const token = useAuthStore.getState().token;
        if (token) {
          const controller = new AbortController();
          const timeout = window.setTimeout(
            () => controller.abort(),
            SESSION_TIMEOUT.logoutRequestTimeoutMs,
          );
          logoutApi(token, {
            signal: controller.signal,
            showGlobalLoading: false,
          })
            .catch(() => {
              snackbarRef.current.warning(
                "Sesión cerrada en este dispositivo",
                "No se pudo confirmar el cierre en el servidor.",
              );
            })
            .finally(() => window.clearTimeout(timeout));
        }
        closeLocalSession();
        snackbarRef.current.info("Sesión cerrada por inactividad");
      },
    });
    monitorRef.current = monitor;
    monitor.start();

    let lastPointerMove = 0;
    const handleActivity = (event) => {
      if (event.type === "pointermove") {
        const now = Date.now();
        if (now - lastPointerMove < SESSION_TIMEOUT.activityThrottleMs) return;
        lastPointerMove = now;
      }
      monitor.activity();
    };
    const handleStorage = (event) => {
      if (event.key === IDLE_ACTIVITY_KEY) monitor.check();
      if (event.key === "aura-iam-auth") {
        try {
          if (storage?.getItem("aura-iam-auth") !== event.newValue) return;
          const persisted = event.newValue ? JSON.parse(event.newValue) : null;
          if (!persisted?.state?.token) closeLocalSession();
        } catch {
          console.warn(
            "No se pudo verificar el estado de sesión de otra pestaña.",
          );
        }
      }
    };
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true }),
    );
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", monitor.check);
    const timer = window.setInterval(monitor.check, 250);
    return () => {
      window.clearInterval(timer);
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, handleActivity),
      );
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", monitor.check);
      monitorRef.current = null;
    };
  }, [hasToken, navigate]);

  if (remaining === null || !hasToken) return null;

  return createPortal(
    <div className="idle-session__layer">
      <IdleSessionWarning
        remaining={remaining}
        onConfirm={() => monitorRef.current?.confirm()}
      />
    </div>,
    document.body,
  );
}

export function IdleSessionWarning({ remaining, onConfirm }) {
  return (
    <ActionDialog
      title="¿Sigues aquí?"
      message={
        <>
          <span>
            Tu sesión se cerrará por inactividad en{" "}
            {Math.ceil(remaining / 1000)} segundos.
          </span>
          <progress
            className="idle-session__progress"
            max={SESSION_TIMEOUT.warningMs}
            value={remaining}
            aria-label="Tiempo restante para cerrar la sesión"
          />
        </>
      }
      confirmLabel="Seguir conectado"
      onConfirm={onConfirm}
    />
  );
}
