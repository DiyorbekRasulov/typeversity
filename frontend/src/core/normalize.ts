// look alike characters that keyboards cant easily type, mapped one to one
// so string lengths never change and indexes stay lined up
const CHAR_MAP: Record<string, string> = {
  '‘': "'", // left single quote
  '’': "'", // right single quote
  '‚': "'",
  '‛': "'",
  '′': "'", // prime
  '“': '"', // left double quote
  '”': '"', // right double quote
  '„': '"',
  '″': '"',
  '–': '-', // en dash
  '—': '-', // em dash
  '−': '-', // minus sign
  ' ': ' ', // non breaking space
  ' ': ' ',
  ' ': ' ',
  '\t': ' ',
};

export function normalizeChar(ch: string): string {
  return CHAR_MAP[ch] ?? ch;
}

// splits by code point instead of utf16 unit so emoji and other astral chars count as one
export function toChars(text: string): string[] {
  const unified = text.normalize('NFC').replace(/\r\n?/g, '\n');
  return Array.from(unified, normalizeChar);
}
