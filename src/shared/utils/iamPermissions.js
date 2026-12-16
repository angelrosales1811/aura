export const CATALOG_PERMISSION_RESOURCES = {
  applications: "resource_iam_applications",
  roles: "resource_iam_roles",
  modules: "resource_iam_modules",
  resources: "resource_iam_resources",
  permissions: "resource_iam_permissions",
  users: "resource_iam_users",
  navigation: "resource_iam_navigation",
  menus: "resource_iam_navigation",
  "menu-items": "resource_iam_navigation",
  sessions: "resource_iam_user_sessions",
};

function getPermissionCodes(profile, resource, applicationCode) {
  if (!profile?.permissions || typeof profile.permissions !== "object") return [];

  const applicationPermissions = applicationCode
    ? [profile.permissions[applicationCode]]
    : Object.values(profile.permissions);
  const resourceCodes = applicationPermissions.flatMap((application) => {
    if (!application || typeof application !== "object") return [];
    const direct = application[resource];
    return Array.isArray(direct) ? direct.map(String) : [];
  });

  return [...new Set(resourceCodes)];
}

function isOctalAccessCode(code) {
  return /^\d{3}$/.test(String(code));
}

export function getCatalogPermissions(profile, catalogType, applicationCode) {
  const resource = CATALOG_PERMISSION_RESOURCES[catalogType];
  if (!resource) {
    return { read: false, create: false, update: false, status: false };
  }

  const codes = getPermissionCodes(profile, resource, applicationCode);
  const validCodes = codes.filter(isOctalAccessCode);

  const hasCode = (...allowed) => allowed.some((code) => validCodes.includes(code));

  return {
    read: hasCode("444", "644", "755", "777"),
    create: hasCode("755", "777"),
    update: hasCode("644", "755", "777"),
    status: hasCode("777"),
  };
}
