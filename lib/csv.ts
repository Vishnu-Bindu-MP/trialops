// Turns rows into CSV text that Excel and Google Sheets open correctly.

type Cell = string | number | boolean | null | undefined | Date;

function toCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return String(value);

  let text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);

  // SECURITY ("CSV injection"): in Excel, a cell starting with = + - @ (or tab / return)
  // can run as a formula. Putting a ' in front makes Excel treat it as plain text.
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;

  // Wrap every cell in quotes, and double any quotes inside it
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((row) => row.map(toCell).join(",")).join("\r\n");
}

// A download response. The \uFEFF at the start tells Excel the file is UTF-8.
export function csvResponse(filename: string, csv: string): Response {
  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store", // never keep patient data in a cache
    },
  });
}