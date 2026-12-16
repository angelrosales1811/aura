export function getApplicationOptionLabel(application) {
  return application.name ??
    application.external_name ??
    application.externalName ??
    application.code ??
    application.internal_name ??
    application.id;
}

export function getOptionApplicationId(option) {
  if (option === null || typeof option !== "object") return undefined;

  return (
    option.applicationId ??
    option.application_id ??
    option.application?.id ??
    option.application?.applicationId ??
    option.application?.application_id ??
    option.module?.applicationId ??
    option.module?.application_id
  );
}

export function filterOptionsByApplication(options, applicationId) {
  if (!applicationId || !Array.isArray(options)) return [];

  return options.filter(
    (option) =>
      String(getOptionApplicationId(option) ?? "") === String(applicationId),
  );
}
