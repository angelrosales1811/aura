import { getOptionApplicationId } from "../../../shared/utils/filterOptionsByApplication";

export function getNextMenuOrder(records, applicationId) {
  let maximum = -1;
  for (const record of records) {
    const recordApplicationId = getOptionApplicationId(record);
    if (recordApplicationId == null || recordApplicationId === "") {
      throw new Error("No se pudo identificar la aplicación de un menú.");
    }
    if (String(recordApplicationId) !== String(applicationId)) continue;
    const rawOrder = record.display_order ?? record.displayOrder;
    const order = Number(rawOrder);
    if (
      rawOrder == null ||
      String(rawOrder).trim() === "" ||
      !Number.isSafeInteger(order) ||
      order < 0 ||
      order === Number.MAX_SAFE_INTEGER
    ) {
      throw new Error("No se pudo calcular el orden: existe un menú con orden inválido.");
    }
    maximum = Math.max(maximum, order);
  }
  return maximum + 1;
}
