const UNITS = ['B', 'KB', 'MB', 'GB'] as const;

/** Formats a byte count for humans, e.g. 1536 -> "1.5 KB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  // Number() drops trailing decimal zeros ("1.50" -> 1.5) but keeps "200".
  return `${Number(value.toFixed(digits))} ${UNITS[unit]}`;
}

export interface SizeChange {
  /** Positive = smaller output (saving), negative = larger output. */
  percentSaved: number;
  smaller: boolean;
  label: string;
}

/** Describes how the output size compares to the original. */
export function describeSizeChange(original: number, output: number): SizeChange {
  if (original <= 0) return { percentSaved: 0, smaller: false, label: 'No change' };
  const percentSaved = ((original - output) / original) * 100;
  const rounded = Math.abs(percentSaved) < 0.1 ? 0 : Math.round(percentSaved * 10) / 10;
  if (rounded > 0) return { percentSaved: rounded, smaller: true, label: `${rounded}% smaller` };
  if (rounded < 0) return { percentSaved: rounded, smaller: false, label: `${Math.abs(rounded)}% larger` };
  return { percentSaved: 0, smaller: false, label: 'No change' };
}
