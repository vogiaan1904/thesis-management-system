import { toCsvCell } from './csv.util';

describe('toCsvCell', () => {
  it('should wrap plain text in quotes', () => {
    expect(toCsvCell('Nguyen Van A')).toBe('"Nguyen Van A"');
  });

  it('should double quotes that appear inside the value', () => {
    expect(toCsvCell('The "Smart" Campus')).toBe('"The ""Smart"" Campus"');
  });

  it.each([
    ['=cmd|calc', `"'=cmd|calc"`],
    ['+123', `"'+123"`],
    ['-123', `"'-123"`],
    ['@SUM(A1:A2)', `"'@SUM(A1:A2)"`],
    ['\t=1+1', `"'\t=1+1"`],
    ['\r=1+1', `"'\r=1+1"`],
  ])('should stop %j from running as a formula', (input, expected) => {
    expect(toCsvCell(input)).toBe(expected);
  });

  it('should keep commas and line breaks inside one cell', () => {
    expect(toCsvCell('IoT, AI\nand more')).toBe('"IoT, AI\nand more"');
  });

  it.each([null, undefined])('should write %s as an empty cell', (value) => {
    expect(toCsvCell(value)).toBe('""');
  });
});
