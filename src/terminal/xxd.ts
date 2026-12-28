/** The output of `xxd -c <columns>` for the UTF-8 bytes of a text. */
export function xxd(text: string, columns = 16) {
  const bytes = [...new TextEncoder().encode(text)];
  const rows: string[] = [];
  for (let at = 0; at < bytes.length; at += columns) {
    const row = bytes.slice(at, at + columns);
    const hex = row.map((b, i) => b.toString(16).padStart(2, '0') + (i % 2 ? ' ' : '')).join('').trimEnd();
    const shown = row.map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('');
    rows.push(`${at.toString(16).padStart(8, '0')}: ${hex.padEnd(Math.ceil(columns * 2.5) - 1)}  ${shown}`);
  }
  return rows.join('\n');
}
