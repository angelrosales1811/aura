const CONNECTORS = new Set([
  "a", "al", "ante", "bajo", "con", "contra", "de", "del", "desde",
  "durante", "e", "en", "entre", "hacia", "hasta", "ni", "o", "para",
  "por", "sin", "sobre", "tras", "u", "y",
]);

export function formatInputLabel(label) {
  let firstWord = true;
  return label.toLocaleLowerCase("es").replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => {
    const capitalize = firstWord || !CONNECTORS.has(word);
    firstWord = false;
    return capitalize ? word[0].toLocaleUpperCase("es") + word.slice(1) : word;
  });
}
