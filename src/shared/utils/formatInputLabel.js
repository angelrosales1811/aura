const CONNECTORS = new Set([
  "a", "al", "ante", "bajo", "con", "contra", "de", "del", "desde",
  "durante", "e", "en", "entre", "hacia", "hasta", "ni", "o", "para",
  "por", "sin", "sobre", "tras", "u", "y",
]);

export function formatInputLabel(label) {
  let firstWord = true;
  return label.replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => {
    const normalized = word.toLocaleLowerCase("es");
    const isAcronym =
      word.length >= 2 &&
      word.length <= 4 &&
      word === word.toLocaleUpperCase("es") &&
      !CONNECTORS.has(normalized);
    const capitalize = firstWord || !CONNECTORS.has(normalized);
    firstWord = false;
    if (isAcronym) return word;
    return capitalize
      ? normalized[0].toLocaleUpperCase("es") + normalized.slice(1)
      : normalized;
  });
}
