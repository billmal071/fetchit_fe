import { resolveOnboardingReferences, type ShopperLookups } from './shopper-onboarding';

const lookups: ShopperLookups = {
  categories: [
    { id: 'cat-food', name: 'Food & Groceries' },
    { id: 'cat-fashion', name: 'Fashion' },
  ],
  locations: [
    { id: 'loc-yaba', name: 'Yaba' },
    { id: 'loc-mile12', name: 'Mile 12 Market' },
  ],
  services: [
    { id: 'svc-wrap', name: 'Gift wrapping', fee: 1500 },
    { id: 'svc-pack', name: 'Packing' },
  ],
};

const base = { categories: [], locations: [], market: '', offersExtraServices: false };

describe('resolveOnboardingReferences', () => {
  it('turns ticked labels into ids', () => {
    const result = resolveOnboardingReferences(
      { ...base, categories: ['Fashion', 'Food & Groceries'], locations: ['Yaba'] },
      lookups
    );

    expect(result.categoryIds).toEqual(['cat-fashion', 'cat-food']);
    expect(result.locationIds).toEqual(['loc-yaba']);
    expect(result.unmatched).toEqual({ categories: [], locations: [] });
  });

  it('matches ignoring case and spacing', () => {
    const result = resolveOnboardingReferences(
      { ...base, categories: ['  food   &  groceries '], locations: ['YABA'] },
      lookups
    );

    expect(result.categoryIds).toEqual(['cat-food']);
    expect(result.locationIds).toEqual(['loc-yaba']);
  });

  it('reports a label the server has no row for instead of sending it', () => {
    const result = resolveOnboardingReferences(
      { ...base, categories: ['Fashion', 'Other'], locations: ['Yaba', 'Atlantis'] },
      lookups
    );

    expect(result.categoryIds).toEqual(['cat-fashion']);
    expect(result.locationIds).toEqual(['loc-yaba']);
    expect(result.unmatched).toEqual({ categories: ['Other'], locations: ['Atlantis'] });
  });

  it('resolves a typed market that happens to be on the list, and reports one that is not', () => {
    const known = resolveOnboardingReferences(
      { ...base, locations: ['Yaba'], market: 'mile 12 market' },
      lookups
    );
    const unknown = resolveOnboardingReferences(
      { ...base, locations: ['Yaba'], market: 'Oyingbo' },
      lookups
    );

    expect(known.locationIds).toEqual(['loc-yaba', 'loc-mile12']);
    expect(unknown.locationIds).toEqual(['loc-yaba']);
    expect(unknown.unmatched.locations).toEqual(['Oyingbo']);
  });

  it('does not send the same id twice', () => {
    const result = resolveOnboardingReferences(
      { ...base, locations: ['Yaba'], market: 'yaba' },
      lookups
    );

    expect(result.locationIds).toEqual(['loc-yaba']);
  });

  it('ignores blank labels', () => {
    const result = resolveOnboardingReferences(
      { ...base, categories: ['', '   '], locations: [''], market: '   ' },
      lookups
    );

    expect(result.categoryIds).toEqual([]);
    expect(result.unmatched).toEqual({ categories: [], locations: [] });
  });

  it('opts into the whole services catalogue, not a literal "ALL"', () => {
    const optedIn = resolveOnboardingReferences({ ...base, offersExtraServices: true }, lookups);
    const optedOut = resolveOnboardingReferences(base, lookups);

    expect(optedIn.serviceIds).toEqual(['svc-wrap', 'svc-pack']);
    expect(optedOut.serviceIds).toBeUndefined();
  });

  it('leaves serviceIds out, not empty, when there is no catalogue yet', () => {
    const result = resolveOnboardingReferences(
      { ...base, offersExtraServices: true },
      { ...lookups, services: [] }
    );

    expect(result.serviceIds).toBeUndefined();
  });
});
