export function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const escapeCell = (raw: unknown): string => {
    let str = raw === null || raw === undefined ? '' : String(raw);
    // Neutralize Excel formula injection on user-supplied values
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return lines.join('\r\n');
}
