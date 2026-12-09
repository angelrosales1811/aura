export function formatRoleName(role) {
  if (typeof role !== "string" || !role.trim()) {
    return "Bienvenido";
  }

  return role
    .trim()
    .replace(/^ROLE_/i, "")
    .replace(/_/g, " ")
    .toUpperCase();
}
