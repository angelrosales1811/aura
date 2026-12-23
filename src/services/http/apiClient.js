import { ENV } from "../../config/env";
import { useAuthStore } from "../auth/authStore";
import { trackedRequest } from "./requestTracker";

const API_URL = ENV.API_URL;

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

function errorMessage(status, data) {
  if (data?.message) {
    return Array.isArray(data.message)
      ? data.message.join(". ")
      : String(data.message);
  }

  const messages = {
    400: "Los datos enviados no son validos.",
    401: "La sesion no es valida. Vuelva a iniciar sesion.",
    403: "No tiene permisos suficientes para realizar esta accion.",
    404: "El registro solicitado no fue encontrado.",
    409: "Ya existe un registro con esos datos.",
    500: "Ocurrio un error interno del servidor.",
  };

  return messages[status] ?? "No fue posible completar la solicitud.";
}

async function parseResponse(response) {
  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

async function refreshAccessToken(expectedToken) {
  const { token, refreshToken } = useAuthStore.getState();
  if (token !== expectedToken) return null;
  if (!refreshToken) return null;

  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) return null;

  const data = await response.json();
  const nextToken = data.accessToken ?? data.token;
  if (!nextToken) return null;
  const current = useAuthStore.getState();
  if (current.token !== expectedToken || current.refreshToken !== refreshToken)
    return null;

  useAuthStore.setState({
    token: nextToken,
    refreshToken: data.refreshToken ?? refreshToken,
  });
  return nextToken;
}

export async function apiRequest(path, options = {}, allowRefresh = true) {
  const { showGlobalLoading = true, ...requestOptions } = options;
  const request = async () => {
    const token = useAuthStore.getState().token;
    const headers = new Headers(requestOptions.headers ?? {});
    headers.set("Accept", "application/json");
    if (requestOptions.body != null)
      headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);

    let response = await fetch(`${API_URL}${path}`, {
      ...requestOptions,
      headers,
    });

    if (response.status === 401 && allowRefresh) {
      const nextToken = await refreshAccessToken(token);
      if (nextToken) {
        headers.set("Authorization", `Bearer ${nextToken}`);
        response = await fetch(`${API_URL}${path}`, {
          ...requestOptions,
          headers,
        });
      } else if (useAuthStore.getState().token === token) {
        useAuthStore.getState().logout();
      }
    }

    const data = await parseResponse(response);
    if (!response.ok) {
      throw new ApiError(
        errorMessage(response.status, data),
        response.status,
        data,
      );
    }

    return data;
  };
  return showGlobalLoading ? trackedRequest(request) : request();
}

export function normalizeCollection(data, { strict = false } = {}) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.records)) return data.records;
  if (strict) throw new Error("La respuesta del servidor no contiene una colección válida.");
  return [];
}
