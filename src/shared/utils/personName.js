const DISALLOWED_NAME_CHARACTERS = /[^\p{L}\p{M}\p{N} ]/gu;

export function sanitizePersonName(value) {
  return typeof value === "string"
    ? value.replace(DISALLOWED_NAME_CHARACTERS, "")
    : "";
}

export function formatPersonName(value) {
  return sanitizePersonName(value)
    .trim()
    .replace(/ +/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      const [first, ...rest] = Array.from(word.toLocaleLowerCase("es-MX"));
      return `${first.toLocaleUpperCase("es-MX")}${rest.join("")}`;
    })
    .join(" ");
}
