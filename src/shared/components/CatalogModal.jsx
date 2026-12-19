import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  CATALOG_SCHEMAS,
  validateCatalogPayload,
} from "../../modules/administration/config/catalogSchemas";
import LucideIconInput, {
  DEFAULT_LUCIDE_ICON,
  LucideIconValue,
} from "./LucideIconInput";
import { getAdministrationTableColumns } from "../../modules/administration/config/administrationTableColumns";
import {
  CATALOG_VIEW_FIELD_SPANS,
  CATALOG_VIEW_IDENTITY_GROUPS,
  getCatalogViewFieldLabel,
} from "../../modules/administration/config/catalogViewLayout";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config";
import {
  formatTableColumnValue,
  groupFirstMatchingTableColumns,
  normalizeTableColumns,
  prioritizeTableColumns,
} from "../utils/normalizeTableColumns";
import { IdentifierValue, useClipboardCopy, ViewValue } from "./ViewValue";
import { numberInputProps, parseNumberInput } from "../utils/numberInput";
import { splitAuditColumns } from "../utils/auditColumns";
import { getGridColumnSpan } from "../utils/getGridColumnSpan";
import { layoutViewFields } from "../utils/layoutViewFields";
import { formatInputLabel } from "../utils/formatInputLabel";
import { isEmptyRequiredValue } from "../utils/isEmptyRequiredValue";
import { getInitials } from "../utils/getInitials";
import { filterOptionsByApplication } from "../utils/filterOptionsByApplication";
import Avatar from "./Avatar";
import AuditFields from "./AuditFields";
import CatalogModalHeader from "./CatalogModalHeader";
import ViewFieldRows from "./ViewFieldRows";
import {
  IDENTIFIER_CONFIG,
  identifierLabel,
  identifierType,
  isIdentifierField,
  readIdentifierValue,
  resolveEntityName,
  useIdentifierDetails,
} from "../utils/identifierResolution";

export function initialValues(fields, record, schemaFields = {}) {
  return fields.reduce((values, field) => {
    let value = record?.[field] ?? record?.[schemaFields[field]?.sourceKey];

    if (field === "module_ids") {
      const moduleValue =
        value ??
        record?.moduleIds ??
        record?.modules?.[0]?.id ??
        record?.modules?.[0]?.module_id ??
        "";
      value = Array.isArray(moduleValue)
        ? (moduleValue[0]?.id ?? moduleValue[0]?.module_id ?? moduleValue[0] ?? "")
        : (moduleValue?.id ?? moduleValue?.module_id ?? moduleValue ?? "");
    }

    const emptyDefault =
      schemaFields[field]?.type === "lucide-icon"
        ? (schemaFields[field]?.defaultValue ?? DEFAULT_LUCIDE_ICON)
        : field === "display_order"
          ? 0
          : "";
    values[field] =
      schemaFields[field]?.type === "lucide-icon" && !value
        ? emptyDefault
        : (value ?? emptyDefault);
    return values;
  }, {});
}

export function buildCatalogPayload(schema, values, mode, record) {
  const fields = mode === "create" ? schema.createFields : schema.editFields;
  const original = initialValues(fields, record, schema.fields);
  return fields.reduce((result, field) => {
    if (mode === "edit" && schema.omitOnEdit?.includes(field)) return result;
    if (
      mode === "edit" &&
      schema.omitUnchangedOnEdit?.includes(field) &&
      String(values[field] ?? "") === String(original[field] ?? "")
    ) return result;
    const value =
      schema.fields[field]?.formatOnSubmit?.(values[field]) ?? values[field];
    if (field === "module_ids") {
      result[field] = value ? [value] : [];
    } else if (value !== "" && value !== undefined) {
      result[field] = value;
    } else if (
      mode === "edit" &&
      schema.sendEmptyOnEdit?.includes(field) &&
      original[field] !== ""
    ) {
      result[field] = "";
    }
    return result;
  }, {});
}

export function validateScopedCatalogSelections(schema, values, mode, record, options) {
  const errors = {};
  const fields = mode === "create" ? schema.createFields : schema.editFields;
  const original = initialValues(fields, record, schema.fields);
  for (const field of fields) {
    const config = schema.fields[field];
    if (!config.activeApplicationScoped) continue;
    const selected = values[field] ?? "";
    if (mode === "edit" && String(selected) === String(original[field] ?? "")) continue;
    const choices = filterOptionsByApplication(
      options[config.optionsSource],
      values.application_id ?? values.applicationId,
    );
    if (!choices.some((item) => item.active === true && String(item.id) === String(selected))) {
      errors[field] = "Selecciona un módulo activo de la aplicación.";
    }
  }
  return errors;
}

export default function CatalogModal({
  isOpen,
  mode,
  catalogType,
  record,
  options = { applications: [], modules: [] },
  loading = false,
  saving = false,
  onClose,
  onSubmit,
  getById,
  lockedFields = [],
  resolveIdentifiers = true,
}) {
  const schema = CATALOG_SCHEMAS[catalogType];
  const requireEditDetail = Boolean(schema.editContextFields || schema.requireDetailForEdit);
  const fields =
    mode === "edit"
      ? schema.editFields
      : mode === "create"
        ? schema.createFields
        : Object.keys(record ?? {});
  const [values, setValues] = useState(() =>
    initialValues(
      fields,
      mode === "edit" && schema.clearEditFields ? null : record,
      schema.fields,
    ),
  );
  const [viewRecord, setViewRecord] = useState(record);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [detailPending, setDetailPending] = useState(
    () => mode === "edit" && requireEditDetail,
  );
  const [detailFailed, setDetailFailed] = useState(false);
  const modalRef = useRef(null);
  const { copiedTarget, copyValue } = useClipboardCopy();
  const identifierDetails = useIdentifierDetails(viewRecord, mode === "view" && resolveIdentifiers);

  useEffect(() => {
    let active = true;
    modalRef.current?.focus();

    async function loadDetail() {
      if (!record?.id || mode === "create" || !getById) return;
      try {
        const detail = await getById(record.id);
        if (!active) return;
        setViewRecord(detail);
        if (mode === "edit") {
          setValues(initialValues(
            schema.editFields,
            schema.clearEditFields ? null : detail,
            schema.fields,
          ));
        }
      } catch (error) {
        if (active) {
          setSubmitError(error.message);
          setDetailFailed(true);
        }
      } finally {
        if (active) setDetailPending(false);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [getById, mode, record?.id, schema.clearEditFields, schema.editFields, schema.fields]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  if (!isOpen) return null;

  const requiredFields = mode === "edit" ? (schema.editRequired ?? schema.required) : schema.required;
  const isIncomplete = requiredFields.some(
    (field) => fields.includes(field) && isEmptyRequiredValue(values[field]),
  );

  const setField = (field, value) => {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (catalogType === "resources" && field === "application_id") {
        const selectedModule = options.modules.find(
          (module) =>
            module.id === current.module_ids &&
            (module.application_id === value ||
              module.applicationId === value),
        );
        next.module_ids = selectedModule?.id ?? "";
      }
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");

    const payload = buildCatalogPayload(schema, values, mode, viewRecord);
    const validationErrors = {
      ...validateCatalogPayload(catalogType, payload, mode),
      ...validateScopedCatalogSelections(schema, values, mode, viewRecord, options),
    };
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      await onSubmit(payload);
    } catch (error) {
      setSubmitError(error.message);
    }
  };

  const applicationOptions = options.applications.filter((item) =>
    mode === "create" ? item.active !== false : true,
  );

  const recordForViewColumns = schema.viewRows
    ? {
        ...(viewRecord ?? {}),
        ...Object.fromEntries(
          schema.viewRows
            .flat()
            .map((key) => [key, viewRecord?.[key] ?? null]),
        ),
      }
    : viewRecord ?? {};
  const viewColumns =
    mode === "view"
      ? normalizeTableColumns([recordForViewColumns], {
          ...getAdministrationTableColumns(catalogType),
          ...(getDefaultTableColumnConfig(catalogType) ?? {}),
        })
      : [];
  const isIdentifier = isIdentifierField;
  const viewEntries = prioritizeTableColumns(
    [
      ...viewColumns.filter(({ key }) => isIdentifier(key)),
      ...viewColumns.filter(
        ({ key }) => !isIdentifier(key) && key !== "description",
      ),
      ...viewColumns.filter(({ key }) => key === "description"),
    ].filter(({ key }) => key !== "id" && key !== "active"),
    ["external_name", "internal_name"],
  );
  const { regular: regularViewEntries, audit: auditViewEntries } =
    splitAuditColumns(viewEntries);
  const { grouped: identityViewEntries, remaining: otherViewEntries } =
    groupFirstMatchingTableColumns(regularViewEntries, CATALOG_VIEW_IDENTITY_GROUPS);
  const viewLayout = schema.viewRows
    ? {
        firstRow: [],
        rows: schema.viewRows
          .map((row) =>
            row
              .map((key) => otherViewEntries.find((entry) => entry.key === key))
              .filter(Boolean),
          )
          .filter((row) => row.length > 0),
        forceRows: true,
      }
    : layoutViewFields(otherViewEntries, {
        firstRowFilled: identityViewEntries.length > 0,
        getSpan: (key) => getGridColumnSpan(key, CATALOG_VIEW_FIELD_SPANS),
      });
  const gridFields = mode === "view" ? [] : fields;
  const regularFields = gridFields.filter(
    (field) => field !== "description",
  );
  const columnCount =
    mode === "view" ? 4 : Math.min(4, Math.max(1, regularFields.length));
  const remainder = regularFields.length % columnCount;
  const lastRowStart =
    remainder === 0 ? regularFields.length : regularFields.length - remainder;

  const getFieldClassName = (field) => {
    const fieldIndex = regularFields.indexOf(field);
    const isDescription = field === "description";
    const isLastRow = fieldIndex >= lastRowStart;
    const span = remainder === 1 && isLastRow ? 4 : 2;

    return [
      "form-group",
      isDescription ? "catalog-field--full-width" : "",
      isLastRow && regularFields.length > columnCount
        ? `catalog-field--span-${span}`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
  };

  const renderUserViewField = (key, label, content) => (
    <div className="form-group catalog-view-field" key={key}>
      <span className="catalog-view-label">{label}</span>
      {content}
    </div>
  );
  const userEmail =
    typeof viewRecord?.email === "string" ? viewRecord.email.trim() : "";
  const userRoleNames = Array.isArray(viewRecord?.roles)
    ? viewRecord.roles
        .filter((role) => role && role.active !== false)
        .map((role) =>
          typeof role.role_name === "string" ? role.role_name.trim() : "",
        )
        .filter(Boolean)
    : [];
  const userRoles = userRoleNames.join(" - ") || "—";
  const rolesUrl = userEmail
    ? `/usuarios/roles_usuario?${new URLSearchParams({ email: userEmail })}`
    : null;

  const renderViewField = ({ key, label, ...column }) => {
    const span = getGridColumnSpan(key, CATALOG_VIEW_FIELD_SPANS);
    const type = identifierType(key);
    const config = IDENTIFIER_CONFIG[type];
    const identifierNameKeys = schema.fields[key]?.identifierNameKeys;
    const identifierConfig =
      config && identifierNameKeys
        ? { ...config, nameKeys: identifierNameKeys }
        : config;
    const rawValue = readIdentifierValue(viewRecord, key);
    const isResolvedIdentifier =
      Boolean(config) &&
      key !== "id" &&
      isIdentifierField(key) &&
      rawValue !== undefined &&
      rawValue !== null &&
      rawValue !== "" &&
      typeof rawValue !== "object";
    const fieldType = schema.fields[key]?.type;
    const option = (options[`${type}s`] ?? []).find(
      (item) => String(item.id) === String(rawValue),
    );
    const entityName =
      resolveEntityName(identifierDetails[key], identifierConfig) ??
      resolveEntityName(viewRecord?.[type], identifierConfig) ??
      resolveEntityName(option, identifierConfig) ??
      rawValue;
    const fieldValue = viewRecord?.[key];
    const fallbackValue = (schema.fields[key]?.viewFallbacks ?? [])
      .map(
        ({ identifierKey, property }) =>
          identifierDetails[identifierKey]?.[property],
      )
      .find((fallback) => fallback !== null && fallback !== undefined && fallback !== "");
    const value =
      fieldValue === null || fieldValue === undefined || fieldValue === ""
        ? fallbackValue
        : fieldValue;

    let content;
    if (isResolvedIdentifier) {
      content = (
        <IdentifierValue
          name={entityName}
          id={rawValue}
          entityLabel={config.label}
          valueLabel={
            schema.fields[key]?.identifierValueLabel ?? config.valueLabel
          }
          copyKey={key}
          copiedTarget={copiedTarget}
          onCopy={copyValue}
        />
      );
    } else if (fieldType === "lucide-icon") {
      content = <LucideIconValue value={value} />;
    } else {
      content = (
        <ViewValue
          value={formatTableColumnValue(value, column)}
          copyTarget={`${key}:value`}
          copied={copiedTarget === `${key}:value`}
          onCopy={copyValue}
        />
      );
    }

    return (
      <div
        className={`form-group catalog-view-field${span === 4 ? " catalog-field--full-width" : span === 2 ? " catalog-field--span-2" : ""}`}
        key={key}
      >
        <span className="catalog-view-label">
          {formatInputLabel(getCatalogViewFieldLabel(
            catalogType,
            key,
            schema.fields[key]?.label ??
              (isResolvedIdentifier ? identifierLabel(key, config) : label),
          ))}
        </span>
        {content}
      </div>
    );
  };

  const renderField = (field) => {    const fieldConfig = schema.fields[field];
    const error = errors[field];
    const commonProps = {
      id: `catalog-${field}`,
      name: field,
      value: values[field] ?? "",
      onChange: (event) =>
        setField(
          field,
          fieldConfig.sanitizeInput
            ? fieldConfig.sanitizeInput(event.target.value)
            : event.target.value,
        ),
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `catalog-${field}-error` : undefined,
      disabled:
        lockedFields.includes(field) ||
        (mode === "edit" && requireEditDetail && (detailPending || detailFailed)),
    };

    let control;
    if (fieldConfig.type === "textarea") {
      control = <textarea {...commonProps} rows={2} />;
    } else if (fieldConfig.type === "select") {
      let choices = applicationOptions;
      let unavailableOriginal = null;
      if (fieldConfig.optionsSource === "modules") {
        const applicationId = values.application_id;
        if (fieldConfig.activeApplicationScoped) {
          choices = filterOptionsByApplication(options.modules, applicationId)
            .filter((module) => module.active === true);
          const original = initialValues([field], viewRecord, schema.fields)[field];
          if (mode === "edit" && original && !choices.some((item) => String(item.id) === String(original))) {
            unavailableOriginal = options.modules.find((item) => String(item.id) === String(original)) ?? { id: original };
          }
        } else {
          choices = options.modules.filter(
            (module) =>
              !applicationId ||
              module.application_id === applicationId ||
              module.applicationId === applicationId,
          );
        }
      }
      control = (
        <select {...commonProps}>
          <option value="" disabled={Boolean(unavailableOriginal)}>
            {field === "module_ids"
              ? "Sin asociar módulo"
              : "Seleccione..."}
          </option>
          {unavailableOriginal && (
            <option value={unavailableOriginal.id} disabled>
              {unavailableOriginal.external_name ?? unavailableOriginal.name ?? unavailableOriginal.id} (no disponible)
            </option>
          )}
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.external_name ??
                option.name ??
                option.internal_name ??
                option.code ??
                option.id}
            </option>
          ))}
        </select>
      );
    } else if (fieldConfig.type === "multiselect") {
      const applicationId = values.application_id;
      const choices = options.modules.filter(
        (module) =>
          !applicationId ||
          module.application_id === applicationId ||
          module.applicationId === applicationId,
      );
      control = (
        <select
          id={`catalog-${field}`}
          name={field}
          multiple
          size={Math.min(6, Math.max(3, choices.length))}
          value={values[field] ?? []}
          onChange={(event) =>
            setField(
              field,
              [...event.target.selectedOptions].map((option) => option.value),
            )
          }
          aria-invalid={Boolean(error)}
        >
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.external_name ??
                option.name ??
                option.internal_name ??
                option.id}
            </option>
          ))}
        </select>
      );
    } else if (fieldConfig.type === "lucide-icon") {
      control = (
        <LucideIconInput
          {...commonProps}
          maxLength={fieldConfig.maxLength}
          allowEmpty={fieldConfig.defaultValue === ""}
        />
      );
    } else {
      control = (
        <input
          {...commonProps}
          type={fieldConfig.type === "number" ? "number" : "text"}
          maxLength={fieldConfig.maxLength}
          {...(fieldConfig.type === "number"
            ? numberInputProps(fieldConfig)
            : {})}
          onChange={
            fieldConfig.type === "number"
              ? (event) =>
                  setField(
                    field,
                    parseNumberInput(event.target.value, fieldConfig),
                  )
              : commonProps.onChange
          }
        />
      );
    }

    return (
      <div className={getFieldClassName(field)} key={field}>
        <label htmlFor={`catalog-${field}`}>{formatInputLabel(fieldConfig.label)}</label>
        {control}
        {error && (
          <span id={`catalog-${field}-error`} className="catalog-field-error">
            {error}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className={`modal catalog-modal${mode === "view" ? " catalog-modal--view" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-modal-title"
        tabIndex="-1"
        ref={modalRef}
      >
        <CatalogModalHeader
          titleId="catalog-modal-title"
          title={
            mode === "create"
              ? `Crear ${schema.label}`
              : mode === "edit"
                ? `Editar ${schema.label}`
                : `Consultar ${schema.label}`
          }
          record={mode === "create" ? null : { ...record, ...viewRecord }}
          copiedTarget={copiedTarget}
          onCopy={copyValue}
        />

        {loading && <div role="status">Cargando informacion...</div>}
        {submitError && (
          <div className="catalog-error" role="alert">
            {submitError}
          </div>
        )}

        {mode === "view" ? (
          <div className="catalog-view-grid catalog-view-grid--grouped">
            <div
              className={`catalog-view-grid__group catalog-view-grid__group--matrix catalog-view-grid__group--administration${catalogType === "users" ? " catalog-view-grid__group--user-profile" : ""}`}
            >
              {catalogType === "users" ? (
                <>
                  <div
                    className="catalog-view-grid__row catalog-user-profile__row"
                    style={{ "--catalog-row-columns": 3 }}
                  >
                    {renderUserViewField(
                      "auth_user_id",
                      "Auth User Id",
                      <ViewValue
                        value={viewRecord?.auth_user_id}
                        copyTarget="auth_user_id:value"
                        copied={copiedTarget === "auth_user_id:value"}
                        onCopy={copyValue}
                      />,
                    )}
                    {renderUserViewField(
                      "email",
                      "Correo Electrónico",
                      <ViewValue
                        value={viewRecord?.email}
                        copyTarget="email:value"
                        copied={copiedTarget === "email:value"}
                        onCopy={copyValue}
                      />,
                    )}
                    {renderUserViewField(
                      "full_name",
                      "Nombre Completo",
                      <ViewValue
                        value={viewRecord?.full_name}
                        copyTarget="full_name:value"
                        copied={copiedTarget === "full_name:value"}
                        onCopy={copyValue}
                      />,
                    )}
                  </div>
                  <div
                    className="catalog-view-grid__row catalog-user-profile__row"
                    style={{ "--catalog-row-columns": 2 }}
                  >
                    {renderUserViewField(
                      "avatar_url",
                      "Avatar Url",
                      <Avatar
                        className="catalog-user-profile__avatar"
                        src={viewRecord?.avatar_url}
                        fallback={
                          getInitials(viewRecord?.full_name) || "—"
                        }
                      />,
                    )}
                    {renderUserViewField(
                      "roles",
                      "Roles",
                      <div className="catalog-user-profile__roles">
                        <ViewValue
                          value={userRoles}
                          copyTarget="roles:value"
                          copied={copiedTarget === "roles:value"}
                          onCopy={copyValue}
                        />
                        {rolesUrl && (
                          <Link
                            className="catalog-user-profile__roles-link"
                            to={rolesUrl}
                            aria-label={`Consultar roles de ${userEmail}`}
                            title="Consultar roles del usuario"
                          >
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </Link>
                        )}
                      </div>,
                    )}
                  </div>
                </>
              ) : (
                <>
                  {identityViewEntries.length > 0 && (
                    <div
                      className={`catalog-view-grid__identity${identityViewEntries.length === 4 ? " catalog-view-grid__identity--four" : ""}`}
                    >
                      {identityViewEntries.map(renderViewField)}
                    </div>
                  )}
                  <ViewFieldRows
                    layout={viewLayout}
                    renderField={renderViewField}
                  />
                </>
              )}
            </div>
            <AuditFields
              key={record?.id}
              columns={auditViewEntries}
              renderField={renderViewField}
            />
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className={`catalog-form catalog-form--columns-${columnCount}`}
          >
            {mode === "edit" &&
              schema.editContextFields?.map((field) => (
                <label
                  className="form-group catalog-form__context-field"
                  key={field}
                >
                  <span>{formatInputLabel(schema.fields[field].label)}</span>
                  <input
                    value={
                      viewRecord?.[field] ??
                      viewRecord?.[schema.fields[field].sourceKey] ??
                      ""
                    }
                    disabled
                  />
                </label>
              ))}
            {fields.map(renderField)}
            <div className="catalog-modal__actions">
              <button
                type="button"
                className="catalog-secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="catalog-primary"
                disabled={
                  saving ||
                  isIncomplete ||
                  detailPending ||
                  (requireEditDetail && detailFailed)
                }
              >
                {saving
                  ? "Guardando..."
                  : mode === "create"
                    ? "Guardar"
                    : "Guardar cambios"}
              </button>
            </div>
          </form>
        )}

        {mode === "view" && (
          <div className="catalog-modal__actions">
            <button
              type="button"
              className="catalog-secondary"
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
