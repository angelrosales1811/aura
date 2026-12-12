import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  normalizeTableColumns,
} from "../utils/normalizeTableColumns";
import { numberInputProps, parseNumberInput, validateNumberValue } from "../utils/numberInput";
import { IdentifierValue, useClipboardCopy, ViewValue } from "./ViewValue";
import { splitAuditColumns } from "../utils/auditColumns";
import AuditFields from "./AuditFields";
import CatalogModalHeader from "./CatalogModalHeader";
import ViewFieldRows from "./ViewFieldRows";
import { layoutViewFields } from "../utils/layoutViewFields";

function initialSelection(schema, record, mode) {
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
    (values, field) => ({ ...values, [field]: "" }),
    {},
  );
}

export default function RelationEditor({
  isOpen,
  mode,
  schema,
  parentLabel,
  record,
  options,
  selectedIds,
  saving,
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState(() =>
    initialSelection(schema, record, mode),
  );
  const [submitError, setSubmitError] = useState("");
  const [error, setError] = useState("");
  const { copiedTarget, copyValue } = useClipboardCopy();
  const identifierDetails = useIdentifierDetails(record, mode === "view");
  const editorRef = useRef(null);

  useEffect(() => {
    if (
      mode === "edit" &&
      schema.catalogType !== "role-permissions" &&
      schema.catalogType !== "menu-elements"
    ) {
      setValues({ [schema.editFields[0]]: [...selectedIds] });
    } else {
      setValues(initialSelection(schema, record, mode));
    }
  }, [mode, record, schema, selectedIds]);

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

  const setField = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitError("");

    for (const field of fields) {
      const value = values[field];
      if (
        schema.fields[field]?.required !== false &&
        (value === "" ||
          value === undefined ||
          (Array.isArray(value) && value.length === 0))
      ) {
        setError("Complete todos los campos obligatorios.");
        return;
      }
      const numberError = validateNumberValue(value, schema.fields[field]);
      if (numberError) {
        setError(`${schema.fields[field].label}: ${numberError}`);
        return;
      }
    }

    try {
      await onSubmit(values);
    } catch (requestError) {
      setSubmitError(requestError.message);
    }
  };

  const choicesFor = (field) => {
    const source = schema.fields[field]?.optionsSource;
    return options[source] ?? [];
  };

  const labelForOption = (option) =>
    option.external_name ??
    option.name ??
    option.externalName ??
    option.internal_name ??
    option.code ??
    option.id;

  const tableColumnConfig = {
    ...getAdministrationTableColumns(schema.catalogType),
    ...(getDefaultTableColumnConfig(schema.catalogType) ?? {}),
  };
  const viewColumns = normalizeTableColumns([record ?? {}], tableColumnConfig);
  const identifierEntries = viewColumns.filter(({ key }) =>
    isIdentifierField(key),
  );
  const contentEntries = viewColumns.filter(
    ({ key }) => !isIdentifierField(key),
  );
  const { regular: regularViewEntries, audit: auditViewEntries } =
    splitAuditColumns(
      [...identifierEntries, ...contentEntries].filter(
        ({ key }) => key !== "id" && key !== "active",
      ),
    );
  const viewLayout = layoutViewFields(regularViewEntries);
  const renderViewField = ({ key, label, ...column }) => {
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
      <div className="form-group catalog-view-field" key={key}>
        <span className="catalog-view-label">
          {isResolvedIdentifier ? displayLabel : label}
        </span>
        {isResolvedIdentifier ? (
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
        className={`modal catalog-modal${mode === "view" ? " catalog-modal--view" : ""}`}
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
          record={mode === "create" ? null : record}
          copiedTarget={copiedTarget}
          onCopy={copyValue}
        />
        {submitError && (
          <div className="catalog-error" role="alert">
            {submitError}
          </div>
        )}
        {mode === "view" ? (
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
          <form className="catalog-form" onSubmit={handleSubmit}>
            {fields.map((field) => {
              const fieldSchema = schema.fields[field];
              const choices = choicesFor(field);
              if (fieldSchema.type === "textarea") {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>
                      {fieldSchema.label}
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
                      {fieldSchema.label}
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
                            {labelForOption(option)}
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
                      {fieldSchema.label}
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
                    {fieldSchema.label}
                  </label>
                  <div className="relation-select">
                    <select
                      id={`relation-${field}`}
                      value={values[field] ?? ""}
                      onChange={(event) => setField(field, event.target.value)}
                    >
                      <option value="">Seleccione...</option>
                      {choices.map((option) => (
                        <option key={option.id} value={option.id}>
                          {labelForOption(option)}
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
                disabled={saving}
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
