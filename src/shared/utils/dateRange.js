function isCalendarDate(value) {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function toUtcInstant(value) {
  const match = typeof value === "string" &&
    value.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (
    !match || !isCalendarDate(match[1]) ||
    Number(match[2] ?? 0) > 23 || Number(match[3] ?? 0) > 59 ||
    Number(match[4] ?? 0) > 59
  ) {
    throw new Error("Introduce una fecha y hora válidas en UTC-6.");
  }
  const time = match[2] ? value.slice(11) : "00:00";
  const utc = new Date(`${match[1]}T${time}-06:00`);
  const result = utc.toISOString();
  if (!/^\d{4}-/.test(result)) throw new Error("La fecha está fuera del rango admitido.");
  return result;
}

export function toUtcDayRange({ startDate = "", endDate = "" }) {
  if ((startDate && !isCalendarDate(startDate)) || (endDate && !isCalendarDate(endDate))) {
    throw new Error("Introduce fechas válidas.");
  }
  if (startDate && endDate && startDate > endDate) {
    throw new Error("La fecha de inicio no puede ser posterior a la fecha de fin.");
  }
  const range = {};
  if (startDate) range.startDate = toUtcInstant(startDate);
  if (endDate) {
    const nextDay = new Date(new Date(toUtcInstant(endDate)).getTime() + 86400000);
    range.endDate = nextDay.toISOString();
    if (!/^\d{4}-/.test(range.endDate)) throw new Error("La fecha está fuera del rango admitido.");
  }
  return range;
}

export function todayUtcMinus6(now = new Date()) {
  return new Date(now.getTime() - 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function recentDateRange(days, now = new Date()) {
  if (!Number.isSafeInteger(days) || days < 1) {
    throw new Error("El número de días debe ser un entero positivo.");
  }
  const endDate = todayUtcMinus6(now);
  const start = new Date(`${endDate}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  if (!Number.isFinite(start.getTime())) throw new Error("La fecha está fuera del rango admitido.");
  const startDate = start.toISOString().slice(0, 10);
  if (!isCalendarDate(startDate)) throw new Error("La fecha está fuera del rango admitido.");
  return { startDate, endDate };
}

export function validateDateRange({ startDate = "", endDate = "" }, today = new Date()) {
  if ((startDate && !isCalendarDate(startDate)) || (endDate && !isCalendarDate(endDate))) {
    return "Introduce fechas válidas.";
  }
  if (startDate && startDate > todayUtcMinus6(today)) {
    return "La fecha de inicio no puede ser posterior al día actual (UTC-6).";
  }
  if (startDate && endDate && startDate > endDate) {
    return "La fecha de inicio no puede ser posterior a la fecha de fin.";
  }
  return "";
}
