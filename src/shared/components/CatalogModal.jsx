import { useEffect, useRef, useState } from "react";
import {
  CATALOG_SCHEMAS,
  validateCatalogPayload,
} from "../../modules/administration/config/catalogSchemas";

function initialValues(fields, record) {
  return fields.reduce((values, field) => {
    let value = record?.[field];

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

    values[field] =
      value ?? (field === "display_order" ? 0 : "");
    return values;
  }, {});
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
}) {
  const schema = CATALOG_SCHEMAS[catalogType];
  const fields =
    mode === "edit"
      ? schema.editFields
      : mode === "create"
        ? schema.createFields
        : Object.keys(record ?? {});
  const [values, setValues] = useState(() => initialValues(fields, record));
  const [viewRecord, setViewRecord] = useState(record);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const modalRef = useRef(null);

  useEffect(() => {
    let active = true;
    modalRef.current?.focus();

    async function loadDetail() {
      if (!record?.id || mode === "create") return;
      try {
        const detail = await getById(record.id);
        if (!active) return;
        setViewRecord(detail);
        if (mode === "edit") {
          setValues(initialValues(schema.editFields, detail));
        }
      } catch (error) {
        if (active) setSubmitError(error.message);
      }
    }

    loadDetail();
    return () => {
      active = false;
    };
  }, [getById, mode, record?.id, schema.editFields]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  if (!isOpen) return null;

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

    const allowedFields =
      mode === "create" ? schema.createFields : schema.editFields;
    const payload = allowedFields.reduce((result, field) => {
      if (field === "module_ids") {
        result[field] = values[field] ? [values[field]] : [];
      } else if (values[field] !== "" && values[field] !== undefined) {
        result[field] = values[field];
      }
      return result;
    }, {});

    const validationErrors = validateCatalogPayload(catalogType, payload, mode);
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

  const viewFields = Object.keys(viewRecord ?? {}).filter(
    (field) => !["password", "passwordHash"].includes(field),
  );
  const gridFields = mode === "view" ? viewFields : fields;
  const regularFields = gridFields.filter(
    (field) => field !== "description",
  );
  const columnCount = Math.min(4, Math.max(1, regularFields.length));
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

  const renderField = (field) => {
    if (mode === "view") {
      const value = viewRecord?.[field];
      return (
        <div
          className={`${getFieldClassName(field)} catalog-view-field`}
          key={field}
        >
          <span className="catalog-view-label">
            {schema.fields[field]?.label ?? field}
          </span>
          <div>
            {Array.isArray(value)
              ? value.join(", ") || "—"
              : value == null
                ? "—"
                : typeof value === "boolean"
                  ? value
                    ? "Activo"
                    : "Inactivo"
                  : String(value)}
          </div>
        </div>
      );
    }

    const fieldConfig = schema.fields[field];
    const error = errors[field];
    const commonProps = {
      id: `catalog-${field}`,
      name: field,
      value: values[field] ?? "",
      onChange: (event) => setField(field, event.target.value),
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `catalog-${field}-error` : undefined,
    };

    let control;
    if (fieldConfig.type === "textarea") {
      control = <textarea {...commonProps} rows={2} />;
    } else if (fieldConfig.type === "select") {
      let choices = applicationOptions;
      if (fieldConfig.optionsSource === "modules") {
        const applicationId = values.application_id;
        choices = options.modules.filter(
          (module) =>
            !applicationId ||
            module.application_id === applicationId ||
            module.applicationId === applicationId,
        );
      }
      control = (
        <select {...commonProps}>
          <option value="">
            {field === "module_ids"
              ? "Sin asociar módulo"
              : "Seleccione..."}
          </option>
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
    } else {
      control = (
        <input
          {...commonProps}
          type={fieldConfig.type === "number" ? "number" : "text"}
          maxLength={fieldConfig.maxLength}
          onChange={
            fieldConfig.type === "number"
              ? (event) =>
                  setField(
                    field,
                    event.target.value === "" ? "" : Number(event.target.value),
                  )
              : commonProps.onChange
          }
        />
      );
    }

    return (
      <div className={getFieldClassName(field)} key={field}>
        <label htmlFor={`catalog-${field}`}>{fieldConfig.label}</label>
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
        className="modal catalog-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-modal-title"
        tabIndex="-1"
        ref={modalRef}
      >
        <h2 id="catalog-modal-title">
          {mode === "create"
            ? `Crear ${schema.label}`
            : mode === "edit"
              ? `Editar ${schema.label}`
              : `Consultar ${schema.label}`}
        </h2>

        {loading && <div role="status">Cargando informacion...</div>}
        {submitError && (
          <div className="catalog-error" role="alert">
            {submitError}
          </div>
        )}

        {mode === "view" ? (
          <div
            className={`catalog-view-grid catalog-form--columns-${columnCount}`}
          >
            {viewFields.map(renderField)}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className={`catalog-form catalog-form--columns-${columnCount}`}
          >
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
