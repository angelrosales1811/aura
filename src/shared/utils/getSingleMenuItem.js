export function getSingleMenuItem(menu) {
  return Array.isArray(menu.items) && menu.items.length === 1
    ? menu.items[0]
    : null;
}
