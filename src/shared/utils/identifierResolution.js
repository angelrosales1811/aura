import { useEffect, useRef, useState } from "react";
import { useSnackbar } from "../components/Snackbar";
import { apiRequest } from "../../services/http/apiClient";

export function isIdentifierField(field) {
  return (
    field === "id" ||
    field === "created_by" ||
    field === "updated_by" ||
    field === "createdBy" ||
    field === "updatedBy" ||
    /(?:_|^)(?:id|ids)$/i.test(field) ||
    /Id(?:s)?$/.test(field)
  );
}

export const IDENTIFIER_CONFIG = {
  application: {
    label: "Aplicación",
    endpoint: "applications",
    nameKeys: [
      "name",
      "external_name",
      "externalName",
      "internal_name",
      "internalName",
    ],
  },
  role: {
    label: "Rol",
    endpoint: "roles",
    nameKeys: [
      "external_name",
      "externalName",
      "name",
      "internal_name",
      "internalName",
    ],
  },
  resource: {
    label: "Recurso",
    endpoint: "resources",
    nameKeys: [
      "external_name",
      "externalName",
      "name",
      "internal_name",
      "internalName",
    ],
  },
  permission: {
    label: "Permiso",
    endpoint: "permissions",
    nameKeys: [
      "external_name",
      "externalName",
      "name",
      "internal_name",
      "internalName",
      "permission_code",
    ],
  },
  module: {
    label: "Módulo",
    endpoint: "modules",
    nameKeys: [
      "external_name",
      "externalName",
      "name",
      "internal_name",
      "internalName",
    ],
  },
  menu: {
    label: "Menú",
    endpoint: "navigation/menus",
    nameKeys: [
      "external_name",
      "externalName",
      "name",
      "internal_name",
      "internalName",
    ],
  },
  menuItem: {
    label: "Elemento de menú",
    endpoint: "navigation/menu-items",
    nameKeys: [
      "external_name",
      "externalName",
      "external_name_item",
      "externalNameItem",
      "name",
      "nombre",
    ],
  },
  user: {
    label: "Usuario",
    endpoint: "users",
    nameKeys: ["email", "full_name", "fullName", "name"],
    valueLabel: "correo",
  },
};

export function identifierType(field) {
  if (
    field === "created_by" ||
    field === "updated_by" ||
    field === "createdBy" ||
    field === "updatedBy"
  ) {
    return "user";
  }
  const normalized = field
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/(?:_|^)ids?$/, "");
  if (normalized === "menu_item") return "menuItem";
  return normalized;
}

export function readIdentifierValue(record, field) {
  if (record?.[field] !== undefined) return record[field];
  const normalizedField = field
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
  return record?.[normalizedField];
}

export function resolveEntityName(entity, config) {
  if (!config || !entity || typeof entity !== "object") return undefined;
  return config.nameKeys
    .map((key) => entity[key])
    .find((value) => value !== undefined && value !== null && value !== "");
}

export function identifierLabel(key, config) {
  if (key === "created_by" || key === "createdBy") return "Creado por";
  if (key === "updated_by" || key === "updatedBy") {
    return "Actualizado por";
  }
  return config?.label ?? key;
}


export function useIdentifierDetails(record, enabled) {
  const [identifierDetails, setIdentifierDetails] = useState({});
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;

  useEffect(() => {
    if (!enabled || !record) {
      setIdentifierDetails({});
      return undefined;
    }
  
    let active = true;
    const requests = Object.entries(IDENTIFIER_CONFIG)
      .flatMap(([type, config]) =>
        Object.keys(record)
          .filter((key) => identifierType(key) === type)
          .map((key) => {
            const id = readIdentifierValue(record, key);
            if (!id || typeof id === "object") return null;
            return {
              key,
              request: apiRequest(
                `/${config.endpoint}/${encodeURIComponent(id)}`,
              ),
            };
          })
          .filter(Boolean),
      )
      .filter(
        (request, index, all) =>
          all.findIndex((candidate) => candidate.key === request.key) === index,
      );
  
    setIdentifierDetails({});
    Promise.allSettled(requests.map(({ request }) => request)).then(
      (results) => {
        if (!active) return;
        const details = {};
        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            details[requests[index].key] = result.value;
          }
        });
        setIdentifierDetails(details);
        const failedCount = results.filter(
          (result) => result.status === "rejected",
        ).length;
        if (failedCount > 0) {
          snackbarRef.current.error(
            "No se pudieron consultar algunos datos",
            `${failedCount} ${failedCount === 1 ? "detalle" : "detalles"} no ${failedCount === 1 ? "está" : "están"} disponible${failedCount === 1 ? "" : "s"}. Se mostrará el identificador como respaldo.`,
          );
        }
      },
    );
  
    return () => {
      active = false;
    };
  }, [enabled, record]);

  return identifierDetails;
}
