import { ENV } from "../../config/env";
import { trackedRequest } from "../../services/http/requestTracker";

const API_URL = ENV.API_URL;

/**
 * Helper para construir headers autenticados
 */
function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

/**
 * Login tradicional
 * POST /auth/login
 */
export async function login(payload) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...payload, applicationCode: ENV.APP_CODE }),
    });

    if (!response.ok) {
      throw new Error("Credenciales inválidas");
    }

    return response.json();
  });
}

/**
 * Perfil autenticado
 * GET /auth/me
 */
export async function getMyProfile(token) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Sesión inválida");
    }

    return response.json();
  });
}

/**
 * Renovar Access Token
 * POST /auth/refresh
 */
export async function refreshToken(refreshToken) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refreshToken,
      }),
    });

    if (!response.ok) {
      throw new Error("No fue posible renovar la sesión");
    }

    return response.json();
  });
}

/**
 * Logout sesión actual
 * POST /auth/logout
 */
export async function logout(token, { signal, showGlobalLoading = true } = {}) {
  const request = async () => {
    const response = await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal,
    });

    if (!response.ok) {
      throw new Error("Error cerrando sesión");
    }

    return response.json();
  };
  return showGlobalLoading ? trackedRequest(request) : request();
}

/**
 * Logout global
 * POST /auth/logout-all
 */
export async function logoutAll(token) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/logout-all`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Error cerrando todas las sesiones");
    }

    return response.json();
  });
}

/**
 * OAuth Google
 * GET /auth/google
 */
export async function getGoogleAuthUrl() {
  return trackedRequest(async () => {
    const redirectTo = `${window.location.origin}/auth/callback`;

    const url = new URL(`${API_URL}/auth/google`);

    url.searchParams.set("redirectTo", redirectTo);

    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error("Error obteniendo URL de Google");
    }

    return response.json();
  });
}

/**
 * Callback OAuth Google
 * POST /auth/google/callback
 */
export async function googleCallback(accessToken) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/google/callback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        accessToken,
        applicationCode: ENV.APP_CODE,
      }),
    });

    if (!response.ok) {
      throw new Error("Error procesando OAuth Google");
    }

    return response.json();
  });
}

/**
 * NUEVO
 * Permisos efectivos del usuario autenticado
 *
 * GET /permissions/effective
 *
 * Recomendado por el Plan de Implementación Empresarial
 */
export async function getEffectivePermissions(token) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/permissions/effective`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("No fue posible obtener los permisos efectivos");
    }

    return response.json();
  });
}

/**
 * NUEVO
 * Token Introspection
 *
 * POST /auth/token/introspect
 *
 * Diseñado para:
 * - Zero Trust
 * - API Gateway
 * - Microservicios
 * - Integraciones externas
 */
export async function introspectToken(tokenToValidate) {
  return trackedRequest(async () => {
    const response = await fetch(`${API_URL}/auth/token/introspect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        token: tokenToValidate,
      }),
    });

    if (!response.ok) {
      throw new Error("Token inválido");
    }

    return response.json();
  });
}

/**
 * Helper empresarial
 *
 * Obtiene:
 * - perfil
 * - permisos efectivos
 *
 * en paralelo
 */
export async function getCurrentUserContext(token) {
  const [profile, permissions] = await Promise.all([
    getMyProfile(token),
    getEffectivePermissions(token),
  ]);

  return {
    profile,
    permissions,
  };
}

/**
 * Helper empresarial
 *
 * Verifica si el usuario tiene acceso
 * a un recurso/permiso específico.
 */
export function hasPermission(effectivePermissions, resource, action) {
  const target = effectivePermissions.permissions?.find(
    (p) => p.resource === resource,
  );

  if (!target) {
    return false;
  }

  return target.actions.includes(action);
}
