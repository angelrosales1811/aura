export function matchesTreeNode(node, query, fields = []) {
  const normalizedQuery = String(query ?? "")
    .trim()
    .toLocaleLowerCase();
  if (!normalizedQuery) return false;
  const searchable = [
    node?.label,
    node?.entityId,
    node?.applicationId,
    ...fields.map((field) => node?.[field] ?? node?.entity?.[field]),
  ].filter((value) => value !== undefined && value !== null);
  return searchable.some((value) =>
    String(value).toLocaleLowerCase().includes(normalizedQuery),
  );
}

export function filterTree(
  node,
  { query = "", type = "all", predicate } = {},
  matchesNode = matchesTreeNode,
) {
  if (!node) return null;
  const children = (node.children ?? [])
    .map((child) => filterTree(child, { query, type, predicate }, matchesNode))
    .filter(Boolean);
  const matchesType = type === "all" || node.type === type;
  const matchesQuery = !query || matchesNode(node, query);
  const matchesPredicate = !predicate || predicate(node);
  if (matchesType && matchesQuery && matchesPredicate) {
    return { ...node, children };
  }
  if (children.length) return { ...node, children };
  return null;
}

export function flattenTree(root) {
  if (!root) return [];
  const result = [];
  const visit = (node, parent = null) => {
    result.push({ node, parent });
    node.children?.forEach((child) => visit(child, node));
  };
  visit(root);
  return result;
}
