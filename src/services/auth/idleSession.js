import { SESSION_TIMEOUT } from "../../config/sessionTimeout";

export const IDLE_ACTIVITY_KEY = "aura-iam-last-activity";

export function resetIdleSession(storage, now = Date.now()) {
  storage.setItem(IDLE_ACTIVITY_KEY, String(now));
}

export function beginIdleSession() {
  try {
    resetIdleSession(window.localStorage);
  } catch {
    console.warn("No se pudo guardar el inicio del control de inactividad.");
  }
}

export function createIdleSessionMonitor({
  storage,
  now = Date.now,
  config = SESSION_TIMEOUT,
  onChange,
  onExpire,
  onStorageError,
}) {
  let lastActivity = now();
  let expired = false;
  let storageAvailable = Boolean(storage);
  let storageErrorReported = false;

  function reportStorageError() {
    storageAvailable = false;
    if (!storageErrorReported) {
      storageErrorReported = true;
      onStorageError();
    }
  }

  function readActivity() {
    if (!storageAvailable) return null;
    try {
      const value = storage.getItem(IDLE_ACTIVITY_KEY);
      if (value === null) return null;
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > now()) {
        reportStorageError();
        return null;
      }
      return parsed;
    } catch {
      reportStorageError();
      return null;
    }
  }

  function saveActivity() {
    if (!storageAvailable) return;
    try {
      resetIdleSession(storage, lastActivity);
    } catch {
      reportStorageError();
    }
  }

  function check() {
    if (expired) return "expired";
    const sharedActivity = readActivity();
    if (sharedActivity !== null)
      lastActivity = Math.max(lastActivity, sharedActivity);
    const elapsed = Math.max(0, now() - lastActivity);
    if (elapsed >= config.idleMs + config.warningMs) {
      expired = true;
      onChange(null);
      onExpire();
      return "expired";
    }
    if (elapsed >= config.idleMs) {
      onChange(config.idleMs + config.warningMs - elapsed);
      return "warning";
    }
    onChange(null);
    return "active";
  }

  function start() {
    if (!storageAvailable) reportStorageError();
    const sharedActivity = readActivity();
    if (sharedActivity !== null) lastActivity = sharedActivity;
    else saveActivity();
    return check();
  }

  function activity() {
    if (check() !== "active") return;
    lastActivity = now();
    saveActivity();
  }

  function confirm() {
    if (check() !== "warning") return false;
    lastActivity = now();
    saveActivity();
    onChange(null);
    return true;
  }

  return { start, check, activity, confirm };
}
