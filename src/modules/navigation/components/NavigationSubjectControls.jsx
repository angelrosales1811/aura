function userLabel(user) {
  return user.fullName ?? user.full_name ?? user.name ?? user.email ?? user.id;
}

function applicationLabel(application) {
  const name =
    application.name ??
    application.external_name ??
    application.externalName ??
    application.internal_name ??
    application.internalName;
  const code = application.code;
  const details = [name, code, application.id].filter(
    (value, index, values) => value && values.indexOf(value) === index,
  );
  return details.join(" · ") || "Aplicación sin nombre";
}

function roleLabel(role) {
  const name = role.external_name ?? role.externalName ?? role.name;
  const internalName = role.internal_name ?? role.internalName;
  return [name, internalName].filter(Boolean).join(" · ") || role.id;
}

function entityDescription(subjectType, subject) {
  if (!subject) return null;
  if (subjectType === "user") {
    return [
      userLabel(subject),
      subject.email,
      subject.id ? `UUID ${subject.id}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return [
    subject.external_name ?? subject.externalName ?? subject.name,
    subject.internal_name ?? subject.internalName,
    subject.applicationId ?? subject.application_id,
    subject.id ? `UUID ${subject.id}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function NavigationSubjectControls({
  idPrefix,
  subjectType,
  onSubjectTypeChange,
  users,
  roles,
  rolesLoading,
  rolesError,
  subjectId,
  onSubjectIdChange,
  roleApplicationId,
  onRoleApplicationChange,
  applications,
  applicationFilterOptions,
  applicationFilterId,
  onApplicationFilterChange,
  hasResult,
}) {
  const subjects = subjectType === "user" ? users : roles;
  const selectedSubject = subjects.find(
    (subject) => String(subject.id) === String(subjectId),
  );
  const description = entityDescription(subjectType, selectedSubject);

  return (
    <div className="navigation-simulator__controls">
      <div
        className="navigation-simulator__subject-mode"
        role="group"
        aria-label="Tipo de simulación"
      >
        <button
          type="button"
          className={subjectType === "user" ? "is-active" : ""}
          aria-pressed={subjectType === "user"}
          onClick={() => onSubjectTypeChange("user")}
        >
          Por usuario
        </button>
        <button
          type="button"
          className={subjectType === "role" ? "is-active" : ""}
          aria-pressed={subjectType === "role"}
          onClick={() => onSubjectTypeChange("role")}
        >
          Por rol
        </button>
      </div>

      {subjectType === "role" && (
        <div className="navigation-simulator__field">
          <label htmlFor={`${idPrefix}-role-application`}>
            Aplicación del rol
          </label>
          <select
            id={`${idPrefix}-role-application`}
            value={roleApplicationId}
            onChange={(event) => onRoleApplicationChange(event.target.value)}
          >
            <option value="">Selecciona una aplicación</option>
            {applications.map((application) => (
              <option key={application.id} value={application.id}>
                {applicationLabel(application)}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="navigation-simulator__field">
        <label htmlFor={`${idPrefix}-subject`}>
          {subjectType === "user" ? "Usuario" : "Rol"}
        </label>
        <select
          id={`${idPrefix}-subject`}
          value={subjectId}
          onChange={(event) => onSubjectIdChange(event.target.value)}
          disabled={
            subjectType === "role" &&
            (!roleApplicationId || rolesLoading || Boolean(rolesError))
          }
        >
          <option value="">
            {subjectType === "user"
              ? "Selecciona un usuario"
              : !roleApplicationId
                ? "Selecciona una aplicación primero"
                : rolesLoading
                  ? "Cargando roles..."
                  : "Selecciona un rol"}
          </option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subjectType === "user" ? userLabel(subject) : roleLabel(subject)}
            </option>
          ))}
        </select>
      </div>

      {rolesError && subjectType === "role" && (
        <div className="navigation-simulator__inline-error" role="alert">
          No se pudieron cargar los roles de esta aplicación.{" "}
          {rolesError.message}
        </div>
      )}

      {description && (
        <p className="navigation-simulator__subject-description">
          {description}
        </p>
      )}

      {hasResult && (
        <div className="navigation-simulator__field">
          <label htmlFor={`${idPrefix}-application-filter`}>
            Aplicación mostrada
          </label>
          <select
            id={`${idPrefix}-application-filter`}
            value={applicationFilterId}
            onChange={(event) => onApplicationFilterChange(event.target.value)}
          >
            <option value="">Todas las aplicaciones</option>
            {applicationFilterOptions.map((application) => (
              <option
                key={`${application.applicationId ?? "unidentified"}`}
                value={
                  application.applicationId ?? "__unidentified_application__"
                }
              >
                {application.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
