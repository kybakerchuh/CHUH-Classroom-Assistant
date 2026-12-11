export const MAX_CHECKLIST_ITEM_LENGTH = 200;

const LEADING_DECORATION_RE =
  /^(?:\s*(?:[-*+•●○▪▫◦‣⁃–—□■☐☑✅✓✔]|\[[xX ]?\]|\(\d{1,3}\)|\d{1,3}[.):]|\([a-zA-Z]\)|[a-zA-Z]\))\s*)+/;

export function cleanSingleChecklistLine(raw: string): string {
  let text = raw
    .replace(/[\u00A0\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip repeated bullet prefixes, checkboxes, or numbering (e.g. "- [ ] 1. do now")
  let prev = '';
  while (text && text !== prev) {
    prev = text;
    text = text.replace(LEADING_DECORATION_RE, '').trim();
  }

  // Strip surrounding stray quotes only if both ends are wrapped
  if (
    text.length >= 2 &&
    ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'")))
  ) {
    text = text.slice(1, -1).trim();
  }

  text = text.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  // Capitalize leading lowercase word unless it's a URL
  if (!/^https?:\/\//i.test(text) && /^[a-z]/.test(text)) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  return text.slice(0, MAX_CHECKLIST_ITEM_LENGTH).trim();
}

function splitInlineFormattedLine(line: string): string[] {
  // Split inline bullet characters (e.g. "• Warmup • Notes • Exit Ticket")
  if (/[•●▪▫◦‣☐☑✅]/.test(line)) {
    const bulletParts = line
      .split(/\s*[•●▪▫◦‣☐☑✅]+\s*/g)
      .map((part) => part.trim())
      .filter(Boolean);
    if (bulletParts.length > 1) {
      return bulletParts;
    }
  }

  // Split inline numbered lists like "1. Warmup 2. Notes 3. Exit Ticket"
  const inlineNumMatches = line.match(/(?:^|\s)\d{1,2}[.)]\s+/g);
  if (inlineNumMatches && inlineNumMatches.length >= 2) {
    const numParts = line
      .split(/\s+(?=\d{1,2}[.)]\s+)/g)
      .map((part) => part.trim())
      .filter(Boolean);
    if (numParts.length > 1) {
      return numParts;
    }
  }

  // Split inline pipe-separated items ("Warm up | Guided notes | Practice")
  if (line.includes(' | ')) {
    const pipeParts = line
      .split(/\s*\|\s*/g)
      .map((part) => part.trim())
      .filter(Boolean);
    if (pipeParts.length > 1) {
      return pipeParts;
    }
  }

  return [line];
}

export function parseAndCleanChecklistInput(raw: string): string[] {
  if (!raw || !raw.trim()) return [];

  const normalized = raw.replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  const expanded: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const parts = splitInlineFormattedLine(trimmed);
    for (const part of parts) {
      const cleaned = cleanSingleChecklistLine(part);
      if (cleaned) {
        expanded.push(cleaned);
      }
    }
  }

  // Deduplicate exact identical cleaned lines within the same paste batch
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of expanded) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }

  return result;
}

export type CourseGroupKey = 'algebra1' | 'algebraplus' | 'other';

export function detectCourseGroup(sectionName: string): CourseGroupKey {
  if (/\balg(?:ebra)?\s*(?:plus|\+)/i.test(sectionName)) return 'algebraplus';
  if (/\balg(?:ebra)?\s*(?:1|i\b)/i.test(sectionName)) return 'algebra1';
  return 'other';
}
