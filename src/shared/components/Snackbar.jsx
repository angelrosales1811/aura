import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

const SnackbarContext = createContext(null);

const durations = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 8000,
};

const icons = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};

export function SnackbarProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  const remove = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((type, title, message, options = {}) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setItems((current) => {
      const duplicate = current.find((item) =>
        item.type === type && item.title === title && item.message === message,
      );
      if (duplicate) return current;
      const next = [...current, { id, type, title, message }];
      return next.slice(-3);
    });

    const duration = options.duration ?? durations[type] ?? durations.info;
    if (duration !== null) {
      timers.current.set(id, window.setTimeout(() => remove(id), duration));
    }
  }, [remove]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  const snackbar = {
    success: (title, message, options) => show("success", title, message, options),
    warning: (title, message, options) => show("warning", title, message, options),
    error: (title, message, options) => show("error", title, message, options),
    info: (title, message, options) => show("info", title, message, options),
  };

  return (
    <SnackbarContext.Provider value={snackbar}>
      {children}
      {createPortal(
        <div className="snackbar-region" aria-live="polite" aria-label="Notificaciones">
          {items.map((item) => {
            const Icon = icons[item.type] ?? Info;
            return (
              <div
                className={`snackbar snackbar--${item.type}`}
                role={item.type === "error" ? "alert" : "status"}
                key={item.id}
              >
                <Icon className="snackbar__icon" size={20} aria-hidden="true" />
                <div className="snackbar__content">
                  <strong>{item.title}</strong>
                  {item.message && <span>{item.message}</span>}
                </div>
                <button type="button" onClick={() => remove(item.id)} aria-label="Cerrar notificacion">
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) throw new Error("useSnackbar debe utilizarse dentro de SnackbarProvider");
  return context;
}
