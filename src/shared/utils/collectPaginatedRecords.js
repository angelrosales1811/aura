export class PaginationCollectionError extends Error {
  constructor(message) {
    super(message);
    this.name = "PaginationCollectionError";
  }
}

export async function collectPaginatedRecords({
  loadPage,
  limit = 100,
  signal,
  onProgress,
  getId,
}) {
  const records = [];
  const ids = new Set();
  let initialTotal;
  let lastPage;
  let incomplete = false;
  for (let page = 1; ; page += 1) {
    if (signal?.aborted)
      throw new DOMException("Consulta cancelada.", "AbortError");
    const result = await loadPage({ page, limit }, signal);
    if (signal?.aborted)
      throw new DOMException("Consulta cancelada.", "AbortError");
    if (
      result.page !== page ||
      result.limit !== limit ||
      !Number.isSafeInteger(result.total) ||
      result.total < 0 ||
      !Array.isArray(result.items) ||
      result.items.length > limit
    ) {
      throw new PaginationCollectionError(
        "El servidor devolvió una paginación incompatible.",
      );
    }
    if (initialTotal === undefined) {
      initialTotal = result.total;
      lastPage = Math.max(1, Math.ceil(initialTotal / limit));
    }
    if (result.total !== initialTotal) incomplete = true;
    const expected = Math.min(
      limit,
      Math.max(0, result.total - (page - 1) * limit),
    );
    if (result.items.length !== expected) {
      incomplete = true;
    }
    for (const record of result.items) {
      const id = getId(record);
      if (id == null || String(id).trim() === "") {
        throw new PaginationCollectionError(
          "El historial contiene identificadores ausentes.",
        );
      }
      if (ids.has(String(id))) {
        incomplete = true;
        continue;
      }
      ids.add(String(id));
      records.push(record);
    }
    onProgress?.({ loaded: records.length, total: result.total });
    const maxPage = Math.max(1, Math.ceil(initialTotal / limit)) + 1;
    lastPage = Math.max(
      lastPage,
      Math.min(maxPage, Math.ceil(result.total / limit)),
    );
    if (page >= lastPage || result.items.length === 0) {
      return { records, incomplete };
    }
  }
}
