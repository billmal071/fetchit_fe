/** Shopping configuration — `/admin/shopping-config` (ADMIN only). */

export interface ShoppingConfig {
  /** Whole NGN. */
  minShopperFee: number;
  maxShopperFee: number;
  deliveryFee: number;
  /** 0..100, at most two decimals (7.5 means 7.5%). */
  serviceChargePercent: number;
  vatPercent: number;
  priceBufferPercent: number;
  /** Whole minutes, 1..43,200. */
  offerWindowMinutes: number;
  shopperAcceptWindowMinutes: number;
  offerAcceptanceWindowMinutes: number;
  updatedAt: string;
  updatedBy: { id: string; username: string } | null;
}

/** The editable fields. */
export type ShoppingConfigField = Exclude<keyof ShoppingConfig, 'updatedAt' | 'updatedBy'>;
export type ShoppingConfigValues = Pick<ShoppingConfig, ShoppingConfigField>;

/** The fields that differ from the loaded config. */
export type ShoppingConfigChanges = Partial<ShoppingConfigValues>;

/**
 * PATCH body: only the changed fields, at least one, plus the optimistic-lock token: the
 * `updatedAt` the form was loaded from. The server refuses with 409 SHOPPING_CONFIG_STALE
 * when the config changed since.
 */
export type UpdateShoppingConfigPayload = ShoppingConfigChanges & { expectedUpdatedAt?: string };

/** Form state: what is typed in each input. */
export type ShoppingConfigDraft = Record<ShoppingConfigField, string>;
export type ShoppingConfigErrors = Partial<Record<ShoppingConfigField, string>>;
