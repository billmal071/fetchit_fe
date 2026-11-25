import type { ExtraService, ShoppingCategory, ShoppingLocation } from '@/types/shopper';

/**
 * The onboarding form lets a shopper tick labelled options ("Fashion",
 * "Yaba"), and its draft is saved to localStorage in that form. The API takes
 * ids from `/shopper/categories`, `/locations` and `/services`, so labels are
 * translated to ids at submit time rather than changing what the form stores.
 */

export interface ShopperLookups {
  categories: ShoppingCategory[];
  locations: ShoppingLocation[];
  services: ExtraService[];
}

export interface OnboardingSelections {
  /** Ticked category labels. */
  categories: string[];
  /** Ticked location labels. */
  locations: string[];
  /** Free-text "add a market not listed" entry; may be empty. */
  market: string;
  /** Opt-in to the whole extra-services catalogue. */
  offersExtraServices: boolean;
}

export interface ResolvedReferences {
  categoryIds: string[];
  locationIds: string[];
  /** Every active service when the shopper opted in; omitted otherwise. */
  serviceIds?: string[];
  /** Labels the server has no row for, so they cannot be recorded. */
  unmatched: { categories: string[]; locations: string[] };
}

const normalise = (label: string): string => label.trim().replace(/\s+/g, ' ').toLowerCase();

function indexByName<T extends { id: string; name: string }>(rows: T[]): Map<string, string> {
  return new Map(rows.map((row) => [normalise(row.name), row.id]));
}

function resolve(labels: string[], byName: Map<string, string>) {
  const ids: string[] = [];
  const unmatched: string[] = [];
  for (const label of labels) {
    if (!label.trim()) continue;
    const id = byName.get(normalise(label));
    if (id === undefined) {
      unmatched.push(label.trim());
    } else if (!ids.includes(id)) {
      ids.push(id);
    }
  }
  return { ids, unmatched };
}

/**
 * Turn the form's labels into the ids the API expects. Matching is by name,
 * ignoring case and spacing. A label with no server row (the "Other" category,
 * or a market typed by hand) cannot be stored: the API has no free-text field
 * for either, so it is reported back instead of being sent and rejected.
 */
export function resolveOnboardingReferences(
  selections: OnboardingSelections,
  lookups: ShopperLookups
): ResolvedReferences {
  const categories = resolve(selections.categories, indexByName(lookups.categories));
  const locations = resolve(
    selections.market.trim() ? [...selections.locations, selections.market] : selections.locations,
    indexByName(lookups.locations)
  );

  return {
    categoryIds: categories.ids,
    locationIds: locations.ids,
    // The catalogue is Fetchit-configured, so "willing to do extras" means all
    // of it. An empty catalogue leaves the field out rather than sending [].
    serviceIds:
      selections.offersExtraServices && lookups.services.length > 0
        ? lookups.services.map((service) => service.id)
        : undefined,
    unmatched: { categories: categories.unmatched, locations: locations.unmatched },
  };
}
