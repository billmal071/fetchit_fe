'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatNaira, itemStateLabel, itemStateTone } from '@/lib/shopper-adapters';
import { StateChip } from './state-chip';
import type { OrderItem } from '@/types/shopper';

interface ItemRowProps {
  item: OrderItem;
  isBusy?: boolean;
  onMarkFound: (price?: number) => void;
  onMarkUnavailable: () => void;
  onRequestPriceChange: (price: number) => void;
  onRequestSubstitution: (data: {
    name: string;
    quantity: number;
    price: number;
    note?: string;
  }) => void;
}

type Panel = 'none' | 'price' | 'substitute';

/**
 * One line of the shopping checklist (PRD §11–§15).
 *
 * A shopper can mark found, record a price change, or mark unavailable and
 * propose a substitute — but never delete a line, and never set an
 * authoritative price. Both actions raise a customer approval instead.
 */
export function ItemRow({
  item,
  isBusy,
  onMarkFound,
  onMarkUnavailable,
  onRequestPriceChange,
  onRequestSubstitution,
}: ItemRowProps) {
  const [panel, setPanel] = useState<Panel>('none');
  const [price, setPrice] = useState('');
  const [subName, setSubName] = useState('');
  const [subQty, setSubQty] = useState('1');
  const [subPrice, setSubPrice] = useState('');
  const [subNote, setSubNote] = useState('');

  const awaitingCustomer =
    item.state === 'PRICE_CHANGE_REQUESTED' || item.state === 'SUBSTITUTION_REQUESTED';
  const settled = item.state === 'PURCHASED' || item.state === 'REMOVED';

  const submitPrice = () => {
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0) return;
    onRequestPriceChange(value);
    setPanel('none');
    setPrice('');
  };

  const submitSubstitution = () => {
    const qty = Number(subQty);
    const value = Number(subPrice);
    if (!subName.trim() || !Number.isFinite(qty) || qty <= 0) return;
    if (!Number.isFinite(value) || value <= 0) return;
    onRequestSubstitution({
      name: subName.trim(),
      quantity: qty,
      price: value,
      note: subNote.trim() || undefined,
    });
    setPanel('none');
    setSubName('');
    setSubQty('1');
    setSubPrice('');
    setSubNote('');
  };

  return (
    <div className="flex w-full flex-col gap-3 rounded-xl border border-hairline bg-surface-subtle p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-heading-sans min-w-0 wrap-anywhere text-sm font-semibold text-strong">
              {item.name}
            </p>
            <StateChip label={itemStateLabel(item.state)} tone={itemStateTone(item.state)} />
          </div>

          <p className="font-ui mt-1 text-[11px] text-body">
            {item.quantity}
            {item.unit ? ` ${item.unit}` : ''}
          </p>

          {/* The five-stage price history the PRD requires. Only figures the
              API actually sent are shown — a blank is not zero. */}
          <dl className="font-ui mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
            <PriceFact label="Customer est." value={item.customerEstimatedPrice} />
            <PriceFact label="Your est." value={item.shopperEstimatedPrice} />
            <PriceFact label="Recorded" value={item.actualPurchasePrice} />
            <PriceFact label="Approved" value={item.approvedPrice} />
            <PriceFact label="Final" value={item.finalPurchasePrice} />
          </dl>

          {item.notes && (
            <p className="font-ui mt-2 text-[11px] text-subtle italic">{item.notes}</p>
          )}

          {item.substitution && (
            <div className="mt-2 rounded-lg border border-hairline bg-surface px-3 py-2">
              <p className="font-ui text-[11px] font-medium text-strong">
                Substitute: {item.substitution.name} × {item.substitution.quantity} ·{' '}
                {formatNaira(item.substitution.price)}
              </p>
              {item.substitution.note && (
                <p className="font-ui mt-0.5 text-[11px] text-subtle">
                  {item.substitution.note}
                </p>
              )}
            </div>
          )}
        </div>

        {!settled && !awaitingCustomer && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <ActionButton onClick={() => onMarkFound()} disabled={isBusy}>
              Found
            </ActionButton>
            <ActionButton onClick={() => setPanel(panel === 'price' ? 'none' : 'price')} disabled={isBusy}>
              Price changed
            </ActionButton>
            <ActionButton onClick={onMarkUnavailable} disabled={isBusy} tone="danger">
              Unavailable
            </ActionButton>
            <ActionButton
              onClick={() => setPanel(panel === 'substitute' ? 'none' : 'substitute')}
              disabled={isBusy}
            >
              Substitute
            </ActionButton>
          </div>
        )}

        {awaitingCustomer && (
          <p className="font-ui shrink-0 text-[11px] font-medium text-accent-yellow-foreground">
            Waiting on the customer
          </p>
        )}
      </div>

      {panel === 'price' && (
        <div className="flex flex-col gap-2 border-t border-hairline pt-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="font-ui text-[11px] font-medium text-subtle">
              Actual price paid (₦)
            </span>
            <Input
              type="number"
              min={0}
              inputMode="numeric"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="h-10"
              placeholder="0"
            />
          </label>
          <Button
            onClick={submitPrice}
            disabled={isBusy}
            size="sm"
            className="bg-brand hover:bg-brand-hover"
          >
            {isBusy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
            Request approval
          </Button>
        </div>
      )}

      {panel === 'substitute' && (
        <div className="flex flex-col gap-3 border-t border-hairline pt-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Substitute name">
              <Input
                value={subName}
                onChange={(event) => setSubName(event.target.value)}
                className="h-10"
                placeholder="e.g. Titus sardines"
              />
            </Field>
            <Field label="Quantity">
              <Input
                type="number"
                min={1}
                value={subQty}
                onChange={(event) => setSubQty(event.target.value)}
                className="h-10"
              />
            </Field>
            <Field label="Price (₦)">
              <Input
                type="number"
                min={0}
                value={subPrice}
                onChange={(event) => setSubPrice(event.target.value)}
                className="h-10"
                placeholder="0"
              />
            </Field>
          </div>
          <Field label="Note to customer (optional)">
            <Input
              value={subNote}
              onChange={(event) => setSubNote(event.target.value)}
              className="h-10"
              placeholder="Why this substitute works"
            />
          </Field>
          <div className="flex justify-end">
            <Button
              onClick={submitSubstitution}
              disabled={isBusy}
              size="sm"
              className="bg-brand hover:bg-brand-hover"
            >
              {isBusy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Propose substitute
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PriceFact({ label, value }: { label: string; value?: number }) {
  if (typeof value !== 'number') return null;
  return (
    <span className="inline-flex gap-1">
      <dt className="text-subtle">{label}</dt>
      <dd className="font-medium tabular-nums text-strong">{formatNaira(value)}</dd>
    </span>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-ui text-[11px] font-medium text-subtle">{label}</span>
      {children}
    </label>
  );
}

function ActionButton({
  onClick,
  disabled,
  tone,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  tone?: 'danger';
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`font-ui rounded-full px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        tone === 'danger'
          ? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
          : 'bg-surface-muted text-strong hover:bg-surface'
      }`}
    >
      {children}
    </button>
  );
}
