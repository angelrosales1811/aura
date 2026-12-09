import { useEffect, useRef, useState } from "react";
import { CATALOG_SCHEMAS, validateCatalogPayload } from "../../modules/administration/config/catalogSchemas";

function initialValues(fields, record) {
  return fields.reduce((values, field) => {
    const value = record?.[field];
    values[field] = Array.isArray(value) ? [...value] : (value ?? (field === "display_order" ? 0 : ""));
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
  const fields = mode === "edit" ? schema.editFields : mode === "create" ? schema.createFields : Object.keys(record ?? {});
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
    return () => { active = false; };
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
        next.module_ids = (current.module_ids ?? []).filter((moduleId) =>
          options.modules.some((module) =>
            module.id === moduleId &&
            (module.application_id === value || module.applicationId === value),
          ),
        );
      }
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");

    const allowedFields = mode === "create" ? schema.createFields : schema.editFields;
    const payload = allowedFields.reduce((result, field) => {
      if (values[field] !== "" && values[field] !== undefined) {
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

  const renderField = (field) => {
    if (mode === "view") {
      const value = viewRecord?.[field];
      return (
        <div className="form-group catalog-view-field" key={field}>
          <span className="catalog-view-label">{schema.fields[field]?.label ?? field}</span>
          <div>{Array.isArray(value) ? value.join(", ") || "—" : value == null ? "—" : typeof value === "boolean" ? (value ? "Activo" : "Inactivo") : String(value)}</div>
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
      control = <textarea {...commonProps} rows={4} />;
    } else if (fieldConfig.type === "select") {
      let choices = applicationOptions;
      if (fieldConfig.optionsSource === "modules") {
        const applicationId = values.application_id;
        choices = options.modules.filter((module) =>
          !applicationId ||
          module.application_id === applicationId ||
          module.applicationId === applicationId,
        );
      }
      control = (
        <select {...commonProps}>
          <option value="">Seleccione...</option>
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.external_name ?? option.name ?? option.internal_name ?? option.code ?? option.id}
            </option>
          ))}
        </select>
      );
    } else if (fieldConfig.type === "multiselect") {
      const applicationId = values.application_id;
      const choices = options.modules.filter((module) =>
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
          onChange={(event) => setField(field, [...event.target.selectedOptions].map((option) => option.value))}
          aria-invalid={Boolean(error)}
        >
          {choices.map((option) => (
            <option key={option.id} value={option.id}>
              {option.external_name ?? option.name ?? option.internal_name ?? option.id}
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
          onChange={fieldConfig.type === "number"
            ? (event) => setField(field, event.target.value === "" ? "" : Number(event.target.value))
            : commonProps.onChange}
        />
      );
    }

    return (
      <div className="form-group" key={field}>
        <label htmlFor={`catalog-${field}`}>{fieldConfig.label}</label>
        {control}
        {error && <span id={`catalog-${field}-error`} className="catalog-field-error">{error}</span>}
      </div>
    );
  };

  const viewFields = Object.keys(viewRecord ?? {}).filter((field) =>
    !["password", "passwordHash"].includes(field),
  );

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal catalog-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-modal-title" tabIndex="-1" ref={modalRef}>
        <h2 id="catalog-modal-title">
          {mode === "create" ? `Crear ${schema.label}` : mode === "edit" ? `Editar ${schema.label}` : `Consultar ${schema.label}`}
        </h2>

        {loading && <div role="status">Cargando informacion...</div>}
        {submitError && <div className="catalog-error" role="alert">{submitError}</div>}

        {mode === "view" ? (
          <div className="catalog-view-grid">{viewFields.map(renderField)}</div>
        ) : (
          <form onSubmit={handleSubmit} className="catalog-form">
            {fields.map(renderField)}
            {catalogType === "permissions" && (
              <p className="catalog-warning">Cambiar el codigo o nombre interno puede afectar autorizacion, JWT y permission cache.</p>
            )}
            {catalogType === "applications" && (
              <p className="catalog-warning">Modifique codigo y ruta con precaucion si existen dependencias.</p>
            )}
            {catalogType === "resources" && (
              <p className="catalog-warning">Cambiar los modulos asociados puede alterar relaciones existentes.</p>
            )}
            <div className="catalog-modal__actions">
              <button type="button" className="catalog-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
              <button type="submit" className="catalog-primary" disabled={saving}>
                {saving ? "Guardando..." : mode === "create" ? "Guardar" : "Guardar cambios"}
              </button>
            </div>
          </form>
        )}

        {mode === "view" && (
          <div className="catalog-modal__actions">
            <button type="button" className="catalog-secondary" onClick={onClose}>Cerrar</button>
          </div>
        )}
      </section>
    </div>
  );
}
