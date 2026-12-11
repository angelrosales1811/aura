import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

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
  return schema.createFields.reduce((values, field) => ({ ...values, [field]: "" }), {});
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
  const [values, setValues] = useState(() => initialSelection(schema, record, mode));
  const [submitError, setSubmitError] = useState("");
  const [error, setError] = useState("");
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
        (value === "" || value === undefined || (Array.isArray(value) && value.length === 0))
      ) {
        setError("Complete todos los campos obligatorios.");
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
    option.external_name ?? option.name ?? option.externalName ?? option.internal_name ?? option.code ?? option.id;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal catalog-modal" role="dialog" aria-modal="true" aria-labelledby="relation-modal-title" tabIndex="-1" ref={editorRef}>
        <h2 id="relation-modal-title">
          {mode === "create"
            ? `Asociar ${schema.associationItemLabel ?? schema.label} a ${parentLabel}`
            : mode === "edit"
              ? `Editar ${schema.label}`
              : `Consultar ${schema.label}`}
        </h2>
        {submitError && <div className="catalog-error" role="alert">{submitError}</div>}
        {mode === "view" ? (
          <div className="catalog-view-grid">
            {Object.entries(record ?? {}).filter(([key]) => !["password", "passwordHash"].includes(key)).map(([key, value]) => (
              <div className="form-group catalog-view-field" key={key}>
                <span className="catalog-view-label">{key}</span>
                <div>{typeof value === "boolean" ? (value ? "Activo" : "Inactivo") : value == null ? "—" : String(value)}</div>
              </div>
            ))}
          </div>
        ) : (
          <form className="catalog-form" onSubmit={handleSubmit}>
            {fields.map((field) => {
              const fieldSchema = schema.fields[field];
              const choices = choicesFor(field);
              if (fieldSchema.type === "textarea") {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>{fieldSchema.label}</label>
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
                    <label htmlFor={`relation-${field}`}>{fieldSchema.label}</label>
                    <div className="relation-select relation-select--multiple">
                      <select
                        id={`relation-${field}`}
                        multiple
                        size={Math.min(8, Math.max(3, choices.length))}
                        value={values[field] ?? []}
                        onChange={(event) => setField(field, [...event.target.selectedOptions].map((option) => option.value))}
                      >
                        {choices.map((option) => (
                          <option key={option.id} value={option.id}>{labelForOption(option)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              }
              if (fieldSchema.type === "text" || fieldSchema.type === "number") {
                return (
                  <div className="form-group" key={field}>
                    <label htmlFor={`relation-${field}`}>{fieldSchema.label}</label>
                    <input
                      id={`relation-${field}`}
                      type={fieldSchema.type === "number" ? "number" : "text"}
                      min={fieldSchema.type === "number" ? 0 : undefined}
                      value={values[field] ?? ""}
                      onChange={(event) => setField(
                        field,
                        fieldSchema.type === "number"
                          ? (event.target.value === "" ? "" : Number(event.target.value))
                          : event.target.value,
                      )}
                    />
                  </div>
                );
              }
              return (
                <div className="form-group" key={field}>
                  <label htmlFor={`relation-${field}`}>{fieldSchema.label}</label>
                  <div className="relation-select">
                    <select
                      id={`relation-${field}`}
                      value={values[field] ?? ""}
                      onChange={(event) => setField(field, event.target.value)}
                    >
                      <option value="">Seleccione...</option>
                      {choices.map((option) => (
                        <option key={option.id} value={option.id}>{labelForOption(option)}</option>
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
            {error && <div className="catalog-field-error" role="alert">{error}</div>}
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
