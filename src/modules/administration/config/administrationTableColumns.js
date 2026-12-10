export const ADMINISTRATION_TABLE_COLUMNS = Object.freeze({
  applications: Object.freeze({
    labels: Object.freeze({
      name: "Nombre",
    }),
  }),
  roles: Object.freeze({
    foreignKeys: Object.freeze(["applicationId"]),
  }),
  modules: Object.freeze({
    foreignKeys: Object.freeze(["application_id"]),
  }),
  resources: Object.freeze({
    foreignKeys: Object.freeze(["application_id"]),
  }),
});

export function getAdministrationTableColumns(catalogType) {
  return ADMINISTRATION_TABLE_COLUMNS[catalogType] ?? {};
}
