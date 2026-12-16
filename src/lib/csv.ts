/**
 * Serializador CSV seguro com suporte a UTF-8 BOM (compatibilidade com Excel pt-BR)
 * e neutralização de fórmula (CSV Injection), incluindo espaços iniciais e pipe.
 */

const FORMULA_PREFIX = /^[=+\-@|\t\r\n]/;

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = String(value);

  if (FORMULA_PREFIX.test(str) || FORMULA_PREFIX.test(str.trimStart())) {
    str = `'${str}`;
  }

  if (/[;"\n\r,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  delimiter = ";"
): string {
  const headerLine = headers.map(escapeCsvCell).join(delimiter);
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(delimiter));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}
