// Tests for pagination clamping and CSV sanitization helpers.
// These are pure functions extracted from the controller for testability.

/** Clamp the limit from a raw query string value to [1, 100]. */
function parseLimit(raw: string | undefined, defaultVal = 10): number {
  const parsed = raw !== undefined ? parseInt(raw, 10) : defaultVal;
  if (isNaN(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 100);
}

/** Sanitize a CSV cell value to prevent formula injection. */
function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

describe('parseLimit', () => {
  it('returns 10 when undefined', () => expect(parseLimit(undefined)).toBe(10));
  it('clamps 999999 to 100', () => expect(parseLimit('999999')).toBe(100));
  it('clamps 0 to 1', () => expect(parseLimit('0')).toBe(1));
  it('handles NaN gracefully', () => expect(parseLimit('abc')).toBe(1));
  it('accepts 50 unchanged', () => expect(parseLimit('50')).toBe(50));
});

describe('sanitizeCsvCell', () => {
  it('prefixes = with single quote', () =>
    expect(sanitizeCsvCell('=cmd|calc')).toBe("'=cmd|calc"));
  it('prefixes + with single quote', () =>
    expect(sanitizeCsvCell('+123')).toBe("'+123"));
  it('prefixes - with single quote', () =>
    expect(sanitizeCsvCell('-123')).toBe("'-123"));
  it('prefixes @ with single quote', () =>
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)"));
  it('leaves normal names unchanged', () =>
    expect(sanitizeCsvCell('Nguyen Van A')).toBe('Nguyen Van A'));
  it('leaves student ID unchanged', () =>
    expect(sanitizeCsvCell('ITITIU20001')).toBe('ITITIU20001'));
});
