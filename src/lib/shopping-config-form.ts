import type {
  ShoppingConfig,
  ShoppingConfigDraft,
  ShoppingConfigErrors,
  ShoppingConfigField,
  ShoppingConfigValues,
  UpdateShoppingConfigPayload,
} from '@/types/shopping-config';

type FieldKind = 'fee' | 'percent' | 'minutes';

interface FieldMeta {
  label: string;
  kind: FieldKind;
}

export const MAX_FEE = 1_000_000_000;
export const MAX_WINDOW_MINUTES = 43_200;

export const FIELD_META: Record<ShoppingConfigField, FieldMeta> = {
  minShopperFee: { label: 'Minimum shopper fee', kind: 'fee' },
  maxShopperFee: { label: 'Maximum shopper fee', kind: 'fee' },
  deliveryFee: { label: 'Delivery fee', kind: 'fee' },
  serviceChargePercent: { label: 'Service charge', kind: 'percent' },
  vatPercent: { label: 'VAT', kind: 'percent' },
  priceBufferPercent: { label: 'Price buffer', kind: 'percent' },
  offerWindowMinutes: { label: 'Bidding window', kind: 'minutes' },
  shopperAcceptWindowMinutes: { label: 'Shopper accept window', kind: 'minutes' },
  offerAcceptanceWindowMinutes: { label: 'Offer acceptance window', kind: 'minutes' },
};

export const CONFIG_FIELDS = Object.keys(FIELD_META) as ShoppingConfigField[];

/**
 * Parse what was typed: spaces are ignored and thousands separators must be real groups of
 * three ("1,500" and "1,000,000" yes, "1,0,0" no). Trailing zeros after the point are not
 * decimals ("5.0" is the whole number 5, which is what the server accepts). Null when it is
 * not a plain number.
 */
function parseNumber(text: string): { value: number; decimals: number } | null {
  const cleaned = text.replace(/\s/g, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(cleaned)) return null;
  const plain = cleaned.replace(/,/g, '');
  const fraction = (plain.split('.')[1] ?? '').replace(/0+$/, '');
  return { value: Number(plain), decimals: fraction.length };
}

export function draftFromConfig(config: ShoppingConfigValues): ShoppingConfigDraft {
  const draft = {} as ShoppingConfigDraft;
  for (const field of CONFIG_FIELDS) draft[field] = String(config[field]);
  return draft;
}

/** Only the fields whose (valid) typed value differs from the loaded one: the PATCH body. */
export function diffConfig(
  original: ShoppingConfigValues,
  draft: ShoppingConfigDraft
): UpdateShoppingConfigPayload {
  const changes: UpdateShoppingConfigPayload = {};
  for (const field of CONFIG_FIELDS) {
    const parsed = parseNumber(draft[field] ?? '');
    if (parsed && parsed.value !== original[field]) changes[field] = parsed.value;
  }
  return changes;
}

function validateField(field: ShoppingConfigField, text: string): string | undefined {
  if (!text || !text.trim()) return 'Required';
  const parsed = parseNumber(text);
  if (!parsed) return 'Enter a number (digits only)';
  const { kind } = FIELD_META[field];
  if (kind === 'percent') {
    if (parsed.decimals > 2) return 'At most two decimal places';
    if (parsed.value > 100) return 'Must be between 0 and 100';
    return undefined;
  }
  if (parsed.decimals > 0) return 'Must be a whole number';
  if (kind === 'fee') {
    return parsed.value > MAX_FEE ? 'Must be at most ₦1,000,000,000' : undefined;
  }
  if (parsed.value < 1 || parsed.value > MAX_WINDOW_MINUTES) {
    return 'Must be between 1 and 43,200 minutes';
  }
  return undefined;
}

export function validateConfigDraft(draft: ShoppingConfigDraft): ShoppingConfigErrors {
  const errors: ShoppingConfigErrors = {};
  for (const field of CONFIG_FIELDS) {
    const message = validateField(field, draft[field] ?? '');
    if (message) errors[field] = message;
  }
  if (!errors.minShopperFee && !errors.maxShopperFee) {
    const min = parseNumber(draft.minShopperFee)!.value;
    const max = parseNumber(draft.maxShopperFee)!.value;
    if (min > max) {
      errors.minShopperFee = `Minimum (${min.toLocaleString('en-NG')}) must not be more than maximum (${max.toLocaleString('en-NG')})`;
    }
  }
  return errors;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-NG');
}

export function formatFieldValue(field: ShoppingConfigField, value: number): string {
  switch (FIELD_META[field].kind) {
    case 'fee':
      return `₦${formatNumber(value)}`;
    case 'percent':
      return `${value}%`;
    default:
      return `${formatNumber(value)} min`;
  }
}

/** "1,440 min = 24 h": a hint for a minutes value; plain minutes when under an hour. */
export function describeMinutes(minutes: number): string {
  const base = `${formatNumber(minutes)} min`;
  if (minutes < 60) return base;
  const unit = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (minutes < 2880) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `${base} = ${hours} h${rest ? ` ${rest} min` : ''}`;
  }
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const parts = [unit(days, 'day', 'days')];
  if (hours) parts.push(`${hours} h`);
  if (rest) parts.push(`${rest} min`);
  return `${base} = ${parts.join(' ')}`;
}

/** "Minimum shopper fee: ₦1,000 -> ₦2,000" lines for the confirmation dialog. */
export function describeChanges(
  original: ShoppingConfig,
  changes: UpdateShoppingConfigPayload
): Array<{ field: ShoppingConfigField; label: string; from: string; to: string }> {
  return CONFIG_FIELDS.filter((field) => changes[field] !== undefined).map((field) => ({
    field,
    label: FIELD_META[field].label,
    from: formatFieldValue(field, original[field]),
    to: formatFieldValue(field, changes[field] as number),
  }));
}
