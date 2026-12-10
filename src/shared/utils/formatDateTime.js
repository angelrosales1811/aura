const DATE_TIME_WITH_ZONE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/i;

const mexicoCityFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Mexico_City",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function formatDateTime(value) {
  if (value === null || value === undefined || value === "") return "—";

  if (
    typeof value !== "string" &&
    !(value instanceof Date)
  ) return "—";
  if (typeof value === "string") {
    const match = value.match(DATE_TIME_WITH_ZONE);
    if (!match) return "—";
    const [
      ,
      year,
      month,
      day,
      hour,
      minute,
      second,
      ,
      ,
      offsetHour,
      offsetMinute,
    ] = match;
    const yearNumber = Number(year);
    const monthNumber = Number(month);
    const dayNumber = Number(day);
    if (
      monthNumber < 1 ||
      monthNumber > 12 ||
      dayNumber < 1 ||
      dayNumber > new Date(Date.UTC(yearNumber, monthNumber, 0)).getUTCDate() ||
      Number(hour) > 23 ||
      Number(minute) > 59 ||
      Number(second) > 59 ||
      Number(offsetHour ?? 0) > 23 ||
      Number(offsetMinute ?? 0) > 59
    ) return "—";
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const parts = Object.fromEntries(
    mexicoCityFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  const localTimeAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const instantAtSecond = Math.floor(date.getTime() / 1000) * 1000;
  const offsetMinutes = Math.round(
    (localTimeAsUtc - instantAtSecond) / 60000,
  );
  const offsetSign = offsetMinutes < 0 ? "-" : "+";
  const absoluteOffset = Math.abs(offsetMinutes);
  const offsetHours = Math.floor(absoluteOffset / 60);
  const offsetRemainder = absoluteOffset % 60;
  const offset = `UTC${offsetSign}${offsetHours}${
    offsetRemainder ? `:${String(offsetRemainder).padStart(2, "0")}` : ""
  } CDMX`;

  return `${parts.day}/${parts.month}/${parts.year} - ${parts.hour}:${parts.minute}:${parts.second} ${offset}`;
}
