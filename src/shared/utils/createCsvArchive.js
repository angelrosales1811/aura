function csvCell(value) {
  let text =
    value == null
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function createCsvArchive(collections) {
  const { strToU8, zipSync } = await import("fflate");
  const files = Object.fromEntries(
    Object.entries(collections).map(([name, rows]) => {
      const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
      const csv = [
        columns.map(csvCell).join(","),
        ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(",")),
      ].join("\r\n");
      return [`${name}.csv`, strToU8(`\uFEFF${csv}`)];
    }),
  );
  return zipSync(files, { level: 6 });
}
