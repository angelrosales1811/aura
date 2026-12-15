import { validateNumberValue } from "../../../shared/utils/numberInput";
import { isEmptyRequiredValue } from "../../../shared/utils/isEmptyRequiredValue";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const CATALOG_SCHEMAS = {
  applications: {
    label: "Aplicacion",
    createFields: ["code", "name", "description", "icon", "route"],
    editFields: ["code", "name", "description", "icon", "route"],
    required: ["code", "name"],
    fields: {
      code: { label: "Codigo", type: "text" },
      name: { label: "Nombre", type: "text" },
      description: { label: "Descripcion", type: "textarea" },
      icon: { label: "Icono Lucide", type: "lucide-icon" },
      route: { label: "Ruta", type: "text" },
    },
  },
  roles: {
    label: "Rol",
    createFields: [
      "applicationId",
      "internal_name",
      "external_name",
      "description",
    ],
    editFields: ["internal_name", "external_name", "description"],
    immutable: ["applicationId"],
    required: ["applicationId", "internal_name", "external_name"],
    fields: {
      applicationId: {
        label: "Aplicacion",
        type: "select",
        optionsSource: "applications",
      },
      internal_name: { label: "Nombre interno", type: "text" },
      external_name: { label: "Nombre visible", type: "text" },
      description: { label: "Descripcion", type: "textarea" },
    },
  },
  modules: {
    label: "Módulo",
    createFields: [
      "internal_name",
      "external_name",
      "route",
      "icon",
      "display_order",
      "application_id",
    ],
    editFields: [
      "internal_name",
      "external_name",
      "route",
      "icon",
      "display_order",
      "application_id",
    ],
    required: ["internal_name", "external_name", "application_id"],
    fields: {
      internal_name: { label: "Nombre interno", type: "text" },
      external_name: { label: "Nombre visible", type: "text" },
      route: { label: "Ruta", type: "text" },
      icon: { label: "Icono Lucide", type: "lucide-icon" },
      display_order: { label: "Orden", type: "number", min: 0 },
      application_id: {
        label: "Aplicacion",
        type: "select",
        optionsSource: "applications",
      },
    },
  },
  resources: {
    label: "Recurso",
    createFields: [
      "internal_name",
      "external_name",
      "description",
      "application_id",
      "module_ids",
    ],
    editFields: [
      "internal_name",
      "external_name",
      "description",
      "application_id",
      "module_ids",
    ],
    required: ["internal_name", "external_name", "application_id"],
    fields: {
      internal_name: { label: "Nombre interno", type: "text" },
      external_name: { label: "Nombre visible", type: "text" },
      description: { label: "Descripcion", type: "textarea" },
      application_id: {
        label: "Aplicacion",
        type: "select",
        optionsSource: "applications",
      },
      module_ids: { label: "Módulo", type: "select", optionsSource: "modules" },
    },
  },
  permissions: {
    label: "Permiso",
    statusField: { name: "permission_code", label: "Código de permiso" },
    createFields: [
      "internal_name",
      "external_name",
      "permission_code",
      "description",
    ],
    editFields: [
      "internal_name",
      "external_name",
      "permission_code",
      "description",
    ],
    required: ["internal_name", "external_name", "permission_code"],
    fields: {
      internal_name: { label: "Nombre interno", type: "text" },
      external_name: { label: "Nombre visible", type: "text" },
      permission_code: {
        label: "Codigo de permiso",
        type: "text",
        maxLength: 3,
      },
      description: { label: "Descripcion", type: "textarea" },
    },
  },
};

export function validateCatalogPayload(catalogType, payload, mode) {
  const schema = CATALOG_SCHEMAS[catalogType];
  const errors = {};

  for (const field of schema.required) {
    if (
      mode === "edit" &&
      schema.editFields &&
      !schema.editFields.includes(field)
    )
      continue;
    const value = payload[field];
    if (isEmptyRequiredValue(value)) {
      errors[field] = "Este campo es obligatorio.";
    }
  }

  if (payload.permission_code !== undefined) {
    if (!/^\d{3}$/.test(String(payload.permission_code))) {
      errors.permission_code =
        "Debe contener exactamente tres caracteres numericos.";
    }
  }

  for (const field of ["applicationId", "application_id"]) {
    if (payload[field] && !uuidPattern.test(payload[field])) {
      errors[field] = "Debe ser un UUID valido.";
    }
  }

  if (payload.module_ids && !uuidPattern.test(payload.module_ids)) {
    errors.module_ids = "Debe seleccionar un módulo valido.";
  }

  for (const [field, config] of Object.entries(schema.fields)) {
    if (field in payload) {
      const numberError = validateNumberValue(payload[field], config);
      if (numberError) errors[field] = numberError;
    }
  }

  return errors;
}
