export class PageRangeError extends Error {
  override name = 'PageRangeError';
}

/**
 * Parses page selections such as "1-5", "2, 4, 6", "1-3, 7, 9-12" or "8-"
 * (page 8 to the end). Returns sorted, unique, 1-based page numbers.
 */
export function parsePageRanges(input: string, totalPages: number): number[] {
  const text = input.trim();
  if (!text) return [];
  const pages = new Set<number>();

  for (const rawPart of text.split(/[,;]+/)) {
    const part = rawPart.trim();
    if (!part) continue;
    const match = /^(\d+)\s*(?:[-–]\s*(\d*))?$/.exec(part);
    if (!match) throw new PageRangeError(`"${part}" is not a valid page or range.`);

    const start = Number(match[1]);
    const isRange = part.includes('-') || part.includes('–');
    const end = isRange ? (match[2] ? Number(match[2]) : totalPages) : start;

    if (start < 1 || end < 1) throw new PageRangeError('Page numbers start at 1.');
    if (start > totalPages || end > totalPages) {
      throw new PageRangeError(`"${part}" is outside the document (${totalPages} pages).`);
    }
    if (start > end) throw new PageRangeError(`"${part}" goes backwards. Use ${end}-${start}.`);
    for (let page = start; page <= end; page++) pages.add(page);
  }
  return [...pages].sort((a, b) => a - b);
}

/** Turns [1,2,3,5,7,8] into "1-3, 5, 7-8". */
export function formatPageRanges(pages: readonly number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let index = 0;
  while (index < sorted.length) {
    const start = sorted[index] as number;
    let end = start;
    while (sorted[index + 1] === end + 1) {
      end++;
      index++;
    }
    parts.push(start === end ? String(start) : `${start}-${end}`);
    index++;
  }
  return parts.join(', ');
}
