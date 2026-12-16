import { catalogueErrors, cataloguePayload } from './catalogue-dialog';
import type { CatalogueItem } from '@/types/admin-console';

const market: CatalogueItem = {
  id: 'm1',
  name: 'Mile 12 Market',
  city: 'Lagos',
  state: null,
  isActive: true,
  providers: 2,
  uses: 5,
  updatedAt: '2026-12-16T00:00:00Z',
};

describe('cataloguePayload', () => {
  const fields = ['name', 'city', 'state'] as const;

  it('sends what was filled in for a new item', () => {
    expect(cataloguePayload(fields, { name: ' Balogun ', city: 'Lagos', state: '' })).toEqual({
      name: 'Balogun',
      city: 'Lagos',
    });
  });

  it('sends only what changed, with an empty value to clear a field', () => {
    expect(
      cataloguePayload(fields, { name: 'Mile 12 Market', city: '', state: 'Lagos' }, market)
    ).toEqual({ city: '', state: 'Lagos' });
    expect(
      cataloguePayload(fields, { name: 'Mile 12 Market', city: 'Lagos', state: '' }, market)
    ).toBeNull();
  });

  it('sends fees as numbers', () => {
    expect(cataloguePayload(['fee'], { fee: '500' })).toEqual({ fee: 500 });
    expect(cataloguePayload(['fee'], { fee: '' }, { ...market, fee: 500 })).toEqual({ fee: null });
  });
});

it('asks for a name and a sensible fee', () => {
  expect(catalogueErrors({ name: ' ' })).toHaveProperty('name');
  expect(catalogueErrors({ name: 'Gift wrap', fee: '12.5' })).toHaveProperty('fee');
  expect(catalogueErrors({ name: 'Gift wrap', fee: '-5' })).toHaveProperty('fee');
  expect(catalogueErrors({ name: 'Gift wrap', fee: '' })).toEqual({});
});
