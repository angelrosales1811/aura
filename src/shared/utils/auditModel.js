export class AuditContractError extends Error {
  constructor(message) {
    super(message);
    this.name = "AuditContractError";
  }
}

export function normalizeAuditPage(response) {
  if (
    !response ||
    typeof response !== "object" ||
    !Number.isInteger(response.page) ||
    response.page < 1 ||
    !Number.isInteger(response.limit) ||
    response.limit < 1 ||
    !Number.isInteger(response.total) ||
    response.total < 0 ||
    !Array.isArray(response.items)
  ) {
    throw new AuditContractError(
      "La respuesta no contiene una página de auditoría válida.",
    );
  }
  const items = response.items.map((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      item.id === null ||
      item.id === undefined ||
      !["string", "number"].includes(typeof item.id) ||
      typeof item.action !== "string" ||
      typeof item.success !== "boolean"
    ) {
      throw new AuditContractError(
        "La respuesta contiene un evento de auditoría incompatible.",
      );
    }
    return {
      id: String(item.id),
      userId: item.userId ?? null,
      moduleName: item.moduleName ?? null,
      entityName: item.entityName ?? null,
      recordId: item.recordId ?? null,
      action: item.action,
      success: item.success,
      oldValues: item.oldValues ?? null,
      newValues: item.newValues ?? null,
      ip: item.ip ?? null,
      createdAt: item.created_at ?? null,
      applicationId: item.applicationId ?? item.application_id ?? null,
    };
  });
  return {
    page: response.page,
    limit: response.limit,
    total: response.total,
    items,
  };
}

export function calculateAuditPagination({ page, limit, total, items }) {
  const totalPages = Math.ceil(total / limit);
  const start = items.length ? (page - 1) * limit + 1 : 0;
  return { totalPages, start, end: start ? start + items.length - 1 : 0 };
}
