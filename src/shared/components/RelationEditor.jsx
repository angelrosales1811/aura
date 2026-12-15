import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { getAdministrationTableColumns } from "../../modules/administration/config/administrationTableColumns";
import { getDefaultTableColumnConfig } from "../config/defaultTableColumns.config";
import {
  IDENTIFIER_CONFIG,
  identifierLabel,
  identifierType,
  isIdentifierField,
  readIdentifierValue,
  resolveEntityName,
  useIdentifierDetails,
} from "../utils/identifierResolution";
import {
  formatTableColumnValue,
  normalizePropertyName,
  normalizeTableColumns,
} from "../utils/normalizeTableColumns";
import { numberInputProps, parseNumberInput, validateNumberValue } from "../utils/numberInput";
import { IdentifierValue, useClipboardCopy, ViewValue } from "./ViewValue";
import { splitAuditColumns } from "../utils/auditColumns";
import AuditFields from "./AuditFields";
import CatalogModalHeader from "./CatalogModalHeader";
import ViewFieldRows from "./ViewFieldRows";
import { layoutViewFields } from "../utils/layoutViewFields";
import { readRelationIdentifier } from "../utils/normalizeRelationRecord";
import { formatInputLabel } from "../utils/formatInputLabel";
import { isEmptyRequiredValue } from "../utils/isEmptyRequiredValue";

function initialSelection(schema, record, mode, createDefaults) {
  if (mode === "edit") {
    if (schema.catalogType === "role-permissions") {
      return {
        applicationId: record?.applicationId ?? record?.application_id ?? "",
        resourceId: record?.resourceId ?? record?.resource_id ?? "",
        permissionId: record?.permissionId ?? record?.permission_id ?? "",
      };
    }
    if (schema.catalogType === "menu-elements") {
      return {
        display_order: record?.displayOrder ?? record?.display_order ?? 0,
        description: record?.description ?? "",
      };
    }
    const field = schema.editFields[0];
    return { [field]: [] };
  }
  return schema.createFields.reduce(
    (values, field) => ({ ...values, [field]: createDefaults?.[field] ?? "" }),
    {},
  );
}

export function resolveRelationValues(schema, mode, values, fixedCreateValues) {
  if (mode !== "create") return values;
  return schema.createFields.reduce((resolved, field) => {
    if (schema.fields[field]?.createFixed) {
      resolved[field] = fixedCreateValues?.[field]?.value ?? "";
    }
    return resolved;
  }, { ...values });
}

export function formatOptionLabelParts(option, parts) {
  return parts
    ?.map((keys) => keys.map((key) => option[key]).find((value) => value != null && value !== ""))
    .filter((value) => value != null)
    .join(" - ");
}

export default function RelationEditor({
  isOpen,
  mode,
  schema,
  parentLabel,
  parentValue,
  fixedCreateValues,
  createDefaults,
  disabledOptionIds,
  record,
  options,
  selectedIds,
  saving,
  detailLoading = false,
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState(() =>
    initialSelection(schema, record, mode, createDefaults),
  );
  const [submitError, setSubmitError] = useState("");
  const [error, setError] = useState("");
  const { copiedTarget, copyValue } = useClipboardCopy();
  const identifierRecord = useMemo(() => {
    if (!schema.viewFieldTooltips || !record) return record;
    const associatedIds = new Set(
      Object.values(schema.viewFieldTooltips).map(({ attribute }) =>
        normalizePropertyName(attribute),
      ),
    );
    const visibleFields = schema.viewFields && new Set(schema.viewFields);
    return Object.fromEntries(
      Object.entries(record).filter(
        ([key]) =>
          !associatedIds.has(normalizePropertyName(key)) &&
          (!visibleFields || visibleFields.has(key)),
      ),
    );
  }, [record, schema.viewFields, schema.viewFieldTooltips]);
  const identifierDetails = useIdentifierDetails(
    identifierRecord,
    mode === "view" && !detailLoading,
  );
  const editorRef = useRef(null);

  useEffect(() => {
    if (
      mode === "edit" &&
      schema.catalogType !== "role-permissions" &&
      schema.catalogType !== "menu-elements"
    ) {
      setValues({ [schema.editFields[0]]: [...selectedIds] });
    } else {
      setValues(initialSelection(schema, record, mode, createDefaults));
    }
  }, [mode, record, schema, selectedIds, createDefaults]);

  useEffect(() => {
    editorRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);


  if (!isOpen) return null;

  const fields = mode === "create" ? schema.createFields : schema.editFields;
  const submissionValues = resolveRelationValues(
    schema,
    mode,
    values,
    fixedCreateValues,
  );
  const isIncomplete = fields.some(
    (field) => schema.fields[field]?.required !== false &&
      isEmptyRequiredValue(submissionValues[field]),
  );

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const isAssociatedOption = (field, value) => {
    const ids = disabledOptionIds?.[field] ?? [];
    return ids.includes(String(value));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitError("");

    for (const field of fields) {
      const value = submissionValues[field];
      if (
        schema.fields[field]?.required !== false &&
        isEmptyRequiredValue(value)
      ) {
        setError("Complete todos los campos obligatorios.");
        return;
      }
      const numberError = validateNumberValue(value, schema.fields[field]);
      if (numberError) {
        setError(`${schema.fields[field].label}: ${numberError}`);
        return;
      }
      if (mode === "create" && value !== "" &&
          schema.fields[field]?.disableAssociatedOnCreate &&
          isAssociatedOption(field, value)) {
        setError("La opción seleccionada ya está asociada.");
        return;
      }
    }

    try {
      await onSubmit(submissionValues);
    } catch (requestError) {
      setSubmitError(requestError.message);
    }
  };

  const choicesFor = (field) => {
    const source = schema.fields[field]?.optionsSource;
    return options[source] ?? [];
  };

  const labelForOption = (option, fieldSchema) => {
    const parts = mode === "create"
      ? formatOptionLabelParts(option, fieldSchema.createOptionLabelParts)
      : "";
    if (parts) return parts;
    return (mode === "create"
      ? fieldSchema.createOptionLabelFields ?? fieldSchema.optionLabelFields
      : fieldSchema.optionLabelFields)
      ?.map((key) => option[key])
      .find((value) => value != null) ??
    option.external_name ??
    option.name ??
    option.externalName ??
    option.internal_name ??
    option.code ??
    option.id;
  };

  const tableColumnConfig = {
    ...getAdministrationTableColumns(schema.catalogType),
    ...(getDefaultTableColumnConfig(schema.catalogType) ?? {}),
  };
  const viewColumns = normalizeTableColumns([record ?? {}], tableColumnConfig);
  const hiddenViewFields = new Set(schema.viewHiddenFields ?? []);
  const allowedViewFields = schema.viewFields && new Set(schema.viewFields);
  const hiddenIdentifierFields = new Set(
    (schema.viewHiddenFields ?? [])
      .filter(isIdentifierField)
      .map(normalizePropertyName),
  );
  const identifierEntries = viewColumns.filter(({ key }) =>
    isIdentifierField(key),
  );
  const contentEntries = viewColumns.filter(
    ({ key }) => !isIdentifierField(key),
  );
  const { regular: regularViewEntries, audit: auditViewEntries } =
    splitAuditColumns(
      [...identifierEntries, ...contentEntries].filter(
        ({ key }) =>
          key !== "id" &&
          key !== "active" &&
          (!allowedViewFields || allowedViewFields.has(key)) &&
          !hiddenViewFields.has(key) &&
          !hiddenIdentifierFields.has(normalizePropertyName(key)),
      ),
    );
  const getViewSpan = (key) => schema.viewFieldSpans?.[key] ?? 1;
  const viewLayout = schema.viewRows
    ? {
        firstRow: [],
        rows: schema.viewRows.map((keys) =>
          keys
            .map((key) => regularViewEntries.find((entry) => entry.key === key))
            .filter(Boolean),
        ).filter((row) => row.length > 0),
        forceRows: true,
      }
    : layoutViewFields(regularViewEntries, {
        getSpan: getViewSpan,
        firstRowFilled: schema.viewUniformRow === true,
      });
  const renderViewField = ({ key, label, ...column }) => {
    const tooltip = schema.viewFieldTooltips?.[key];
    const tooltipType = tooltip ? identifierType(tooltip.attribute) : undefined;
    const tooltipConfig = IDENTIFIER_CONFIG[tooltipType];
    const tooltipValue = tooltip
      ? readRelationIdentifier(record, tooltip.attribute)
      : undefined;
    const type = identifierType(key);
    const config = IDENTIFIER_CONFIG[type];
    const isResolvedIdentifier =
      Boolean(config) && key !== "id" && isIdentifierField(key);
    const identifierValue = isResolvedIdentifier
      ? readIdentifierValue(record, key)
      : undefined;
    const detail = identifierDetails[key];
    const option = (options[`${type}s`] ?? []).find(
      (item) => String(item.id) === String(identifierValue),
    );
    const nestedEntity = record?.[type];
    const entityName =
      resolveEntityName(detail, config) ??
      resolveEntityName(nestedEntity, config) ??
      resolveEntityName(option, config) ??
      identifierValue ??
      "—";
    const displayLabel = identifierLabel(key, config);
    const valueLabel = config?.valueLabel ?? "nombre";

    return (
      <div
        className={`form-group catalog-view-field${getViewSpan(key) === 2 ? " catalog-field--span-2" : ""}`}
        key={key}
        title={
          tooltipValue ? `${tooltip.label}: ${tooltipValue}` : undefined
        }
      >
        <span className="catalog-view-label">
          {formatInputLabel(
            isResolvedIdentifier && !allowedViewFields ? displayLabel : label,
          )}
        </span>
        {tooltip && tooltipValue ? (
          <IdentifierValue
            name={formatTableColumnValue(record?.[key], column)}
            id={tooltipValue}
            entityLabel={tooltipConfig?.label}
            valueLabel={tooltip.valueLabel ?? tooltipConfig?.valueLabel}
            copyKey={key}
            copiedTarget={copiedTarget}
            onCopy={copyValue}
          />
        ) : isResolvedIdentifier ? (
          <IdentifierValue
            name={entityName}
            id={identifierValue}
            entityLabel={config?.label}
            valueLabel={valueLabel}
            copyKey={key}
            copiedTarget={copiedTarget}
            onCopy={copyValue}
          />
        ) : (
          <ViewValue
            value={formatTableColumnValue(record?.[key], column)}
            copyTarget={`${key}:value`}
            copied={copiedTarget === `${key}:value`}
            onCopy={copyValue}
          />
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
        className={`modal catalog-modal${mode === "view" ? " catalog-modal--view" : ""}${mode === "create" ? " catalog-modal--compact" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="relation-modal-title"
        tabIndex="-1"
        ref={editorRef}
      >
        <CatalogModalHeader
          titleId="relation-modal-title"
          title={
            mode === "create"
              ? `Asociar ${schema.associationItemLabel ?? schema.label} a ${parentLabel}`
              : mode === "edit"
                ? `Editar ${schema.label}`
                : `Consultar ${schema.label}`
          }
          record={mode === "create" || detailLoading ? null : record}
          copiedTarget={copiedTarget}
          onCopy={copyValue}
          statusLabel={schema.headerStatusLabel}
        />
        {submitError && (
          <div className="catalog-error" role="alert">
            {submitError}
          </div>
        )}
        {mode === "view" && detailLoading ? (
          <div className="catalog-view-grid" role="status">
            Cargando información...
          </div>
        ) : mode === "view" ? (
          <div className="catalog-view-grid catalog-view-grid--grouped">
            <div className="catalog-view-grid__group catalog-view-grid__group--matrix">
              <ViewFieldRows layout={viewLayout} renderField={renderViewField} />
            </div>
            <AuditFields
              key={record?.id}
              columns={auditViewEntries}
              renderField={renderViewField}
            />
          </div>
        ) : (
          <form
            className={`catalog-form${mode === "create" && schema.createParentField ? " catalog-form--with-parent" : ""}`}
            onSubmit={handleSubmit}
          >
            {mode === "create" && schema.createParentField && (
              <div className="form-group">
                <label htmlFor="relation-parent">
                  {formatInputLabel(schema.createParentField.label)}
                </label>
                <input
                  id="relation-parent"
                  type="text"
                  value={parentValue ?? ""}
                  disabled
                />
              </div>
            )}
            {fields.map((field) => {
              const fieldSchema = schema.fields[field];
              const choices = choicesFor(field);
              if (mode === "create" && fieldSchema.createFixed) {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>
                      {formatInputLabel(fieldSchema.createLabel ?? fieldSchema.label)}
                    </label>
                    <input
                      id={`relation-${field}`}
                      type="text"
                      value={fixedCreateValues?.[field]?.label ?? ""}
                      disabled
                    />
                  </div>
                );
              }
              if (fieldSchema.type === "textarea") {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>
                      {formatInputLabel(fieldSchema.label)}
                    </label>
                    <textarea
                      id={`relation-${field}`}
                      rows={4}
                      value={values[field] ?? ""}
                      onChange={(event) => setField(field, event.target.value)}
                    />
                  </div>
                );
              }
              if (fieldSchema.type === "multiselect") {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>
                      {formatInputLabel(fieldSchema.label)}
                    </label>
                    <div className="relation-select relation-select--multiple">
                      <select
                        id={`relation-${field}`}
                        multiple
                        size={Math.min(8, Math.max(3, choices.length))}
                        value={values[field] ?? []}
                        onChange={(event) =>
                          setField(
                            field,
                            [...event.target.selectedOptions].map(
                              (option) => option.value,
                            ),
                          )
                        }
                      >
                        {choices.map((option) => (
                          <option key={option.id} value={option.id}>
                            {labelForOption(option, fieldSchema)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              }
              if (
                fieldSchema.type === "text" ||
                fieldSchema.type === "number"
              ) {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>
                      {formatInputLabel(fieldSchema.label)}
                    </label>
                    <input
                      id={`relation-${field}`}
                      type={fieldSchema.type === "number" ? "number" : "text"}
                      {...(fieldSchema.type === "number"
                        ? numberInputProps(fieldSchema)
                        : {})}
                      value={values[field] ?? ""}
                      onChange={(event) =>
                        setField(
                          field,
                          fieldSchema.type === "number"
                            ? parseNumberInput(event.target.value, fieldSchema)
                            : event.target.value,
                        )
                      }
                    />
                  </div>
                );
              }
              return (
                <div className="form-group" key={field}>
                  <label htmlFor={`relation-${field}`}>
                    {formatInputLabel(fieldSchema.label)}
                  </label>
                  <div className="relation-select">
                    <select
                      id={`relation-${field}`}
                      value={values[field] ?? ""}
                      disabled={mode === "create" && Boolean(fieldSchema.createDependsOn) &&
                        !values[fieldSchema.createDependsOn]}
                      onChange={(event) => setField(field, event.target.value)}
                    >
                      <option value="">Seleccione...</option>
                      {choices.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          disabled={
                            mode === "create" &&
                            fieldSchema.disableAssociatedOnCreate &&
                            isAssociatedOption(field, option.id)
                          }
                        >
                          {labelForOption(option, fieldSchema)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="relation-select__icon"
                      size={18}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              );
            })}
            {error && (
              <div className="catalog-field-error" role="alert">
                {error}
              </div>
            )}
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
                disabled={saving || isIncomplete}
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
