import { parsePagination } from './pagination.util';

describe('parsePagination', () => {
  it('should default to the first page of 10', () => {
    expect(parsePagination()).toMatchObject({ page: 1, limit: 10 });
  });

  it('should use valid values as given', () => {
    expect(parsePagination('3', '50')).toMatchObject({ page: 3, limit: 50 });
  });

  it('should cap the limit at 100', () => {
    expect(parsePagination('1', '999999').limit).toBe(100);
  });

  it.each(['0', 'abc', ''])('should use the default for %j', (raw) => {
    expect(parsePagination(raw, raw)).toMatchObject({ page: 1, limit: 10 });
  });

  it('should raise negative values to 1', () => {
    expect(parsePagination('-5', '-5')).toMatchObject({ page: 1, limit: 1 });
  });
});
