/**
 * Reads JSON the way people actually paste it: a whole AI reply with the spec
 * in a ```json block and sentences around it, or text that went through a
 * word processor or chat app on the way (curly quotes, a trailing comma).
 */
export interface ParsedJson { ok: boolean; value?: unknown; notes: string[] }

export const parseLooseJson = (input: string): ParsedJson => {
  let text = input.trim();
  const fence = text.match(/```[a-z]*\s*\n?([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  else {
    const start = text.indexOf('{'), end = text.lastIndexOf('}');
    if (start > 0 && end > start) text = text.slice(start, end + 1);
  }
  try { return { ok: true, value: JSON.parse(text), notes: [] }; } catch { /* try the repairs below */ }

  const notes: string[] = [];
  let fixed = text;
  if (/[“”„″]/.test(fixed)) {
    fixed = fixed.replace(/[“”„″]/g, '"');
    notes.push('Curly quotes were read as straight quotes.');
  }
  const noTrailing = fixed.replace(/,(\s*[}\]])/g, '$1');
  if (noTrailing !== fixed) { fixed = noTrailing; notes.push('A comma before a closing bracket was ignored.'); }
  try { return { ok: true, value: JSON.parse(fixed), notes }; } catch { return { ok: false, notes: [] }; }
};
