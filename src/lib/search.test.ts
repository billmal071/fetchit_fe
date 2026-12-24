import { matchesSearch } from './search';

describe('matchesSearch', () => {
  it('matches every word, in any field and any case', () => {
    expect(matchesSearch('mile TOMATO', 'Fresh tomatoes', 'Mile 12 Market')).toBe(true);
    expect(matchesSearch('mile yam', 'Fresh tomatoes', 'Mile 12 Market')).toBe(false);
  });

  it('matches everything for a blank term and copes with missing fields', () => {
    expect(matchesSearch('  ', undefined)).toBe(true);
    expect(matchesSearch('sink', undefined, null)).toBe(false);
  });
});
