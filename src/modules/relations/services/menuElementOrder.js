import { readRelationIdentifier } from "../../../shared/utils/normalizeRelationRecord";

export function readMenuElementOrder(record) {
  const value = record?.display_order ?? record?.displayOrder;
  if (value == null || String(value).trim() === "" ||
      !/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value))) {
    throw new Error("No se pudo identificar el orden de un elemento asociado.");
  }
  return Number(value);
}

export function getMenuOrderChange(records, selected, newOrder) {
  const itemId = readRelationIdentifier(selected, "menu_item_id");
  if (!selected?.id || !itemId || !Number.isSafeInteger(newOrder) || newOrder < 0) {
    throw new Error("No se pudo identificar la relación o el nuevo orden.");
  }
  for (const record of records) {
    if (!record?.id || !readRelationIdentifier(record, "menu_item_id") ||
        (record.active !== true && record.active !== false)) {
      throw new Error("No se pudo identificar una relación del menú.");
    }
    readMenuElementOrder(record);
  }
  const matching = records.filter((record) => String(record.id) === String(selected.id));
  if (matching.length !== 1 ||
      String(readRelationIdentifier(matching[0], "menu_item_id")) !== String(itemId) ||
      matching[0].active !== selected.active ||
      readMenuElementOrder(matching[0]) !== readMenuElementOrder(selected)) {
    throw new Error("La relación cambió. Actualice la tabla e inténtelo de nuevo.");
  }
  const previousOrder = readMenuElementOrder(selected);
  if (previousOrder === newOrder) {
    throw new Error("El elemento ya tiene ese orden.");
  }
  const matches = records.filter((record) =>
    String(record.id) !== String(selected.id) && readMenuElementOrder(record) === newOrder,
  );
  if (matches.length > 1) {
    throw new Error("El orden pertenece a varias relaciones y no se puede intercambiar.");
  }
  const conflict = matches[0] ?? null;
  if (conflict && (selected.active !== true || conflict.active !== true)) {
    throw new Error("No se puede intercambiar el orden con una relación inactiva.");
  }
  if (conflict && records.some((record) =>
    String(record.id) !== String(selected.id) && readMenuElementOrder(record) === previousOrder,
  )) {
    throw new Error("El orden actual pertenece a varias relaciones y no se puede intercambiar.");
  }
  return { itemId, previousOrder, conflict };
}
