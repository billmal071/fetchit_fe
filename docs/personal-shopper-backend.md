# Personal Shopper — Backend Implementation Specification

Companion to `Fetchit_Personal_Shopper_PRD_and_Route_Specification.docx`.

The frontend for the Personal Shopper order spine is **built and wired**. It calls the
endpoints below through `src/lib/shopper.ts` and renders whatever they return. None of
them exist yet: the live spec at `https://fetchit.83.136.251.3.sslip.io/docs-json` has 43 paths
and zero shopper, order, offer, wallet, payout or advance routes.

This document is the contract. Implement these and the UI works with no frontend change.

---

## 1. Conventions

Inherited from the existing handyman endpoints — do not diverge.

| Concern | Convention |
| --- | --- |
| Base path | `/api/v1` |
| Auth | `Authorization: Bearer <accessToken>`, `bearer` security scheme |
| Success envelope | `{ "success": true, "message": string, "data": T, "timestamp": ISO8601 }` |
| Paginated envelope | Same, plus `"meta": { page, limit, total, totalPages }` |
| Error envelope | `{ "success": false, "message", "error", "statusCode", "timestamp", "path" }` |
| Pagination query | `page` (min 1, default 1), `limit` (1–100, default 10), `sortBy`, `sortOrder` (`ASC`/`DESC`) |
| Money | Integer NGN. No minor units, no strings, no floats. |
| Role guard | `PERSONAL_SHOPPER` (already in the `UserResponseDto.role` enum) |

Two conventions the frontend depends on specifically:

- **`404` means "not implemented yet".** The UI shows a distinct "endpoint isn't available
  on the API yet" message on 404 rather than a generic failure. Once shipped, use `404`
  only for genuinely missing resources.
- **`403` means "not eligible".** Used for a shopper who is not `APPROVED` trying to reach
  the request feed, mirroring `GET /handyman/service-requests/browse`.

### Non-negotiables from the PRD

1. **The backend calculates every monetary figure.** The frontend never sums line items
   into an authoritative total. `FinancialBreakdown` is returned, never posted.
2. **The shopper cannot edit the customer total.** They submit line inputs; the server
   recalculates.
3. **A shopper-side change never silently alters the customer's obligation.** A price
   change or substitution creates a *pending approval*; only an approved amount becomes
   authoritative.
4. **Every material action emits a structured audit event** (§7 below), not just chat text.
5. **A shopper may never remove an item** or touch a customer wallet balance.
6. **Eligibility thresholds are server config**, never shipped to the client as numbers.

---

## 2. Data model

### 2.1 Shopper profile

```
shopper_profiles
  id                       uuid pk
  user_id                  uuid fk -> users (unique)
  account_state            enum   -- §2.2
  display_name             text
  bio                      text
  years_of_experience       int
  avatar_url               text
  is_online                bool default false
  rating                   numeric(3,2)
  completed_orders         int default 0
  completion_rate          numeric(5,2)
  payout_account_verified  bool default false
  rejection_reason         text
  created_at / updated_at  timestamptz

shopper_categories   (shopper_profile_id, category_id)   -- join
shopper_locations    (shopper_profile_id, location_id)   -- join
shopper_services     (shopper_profile_id, service_id)    -- join
shopper_availability (shopper_profile_id, weekday, start_time, end_time)
```

### 2.2 Enums

Emit these strings verbatim — the frontend unions match them exactly
(`src/types/shopper.ts`).

**`ShopperAccountState`** — `REGISTERED`, `ONBOARDING`, `VERIFICATION_PENDING`,
`VERIFICATION_REQUIRES_UPDATE`, `APPROVED`, `SUSPENDED`, `DEACTIVATED`

**`OfferState`** — `PENDING`, `ACCEPTED`, `REJECTED`, `EXPIRED`, `WITHDRAWN`

**`OrderState`** — `ASSIGNED`, `SHOPPER_ACCEPTED`, `SHOPPING_STARTED`,
`AWAITING_APPROVAL`, `PREPARATION`, `RECEIPT_PENDING`, `SHOPPING_COMPLETED`,
`READY_FOR_HANDOFF`, `IN_TRANSIT`, `COMPLETED`, `CANCELLED`

**`OrderItemState`** — `PENDING`, `FOUND`, `PRICE_CHANGE_REQUESTED`, `PRICE_APPROVED`,
`PRICE_REJECTED`, `UNAVAILABLE`, `SUBSTITUTION_REQUESTED`, `SUBSTITUTION_APPROVED`,
`SUBSTITUTION_REJECTED`, `PURCHASED`, `REMOVED`

**`ApprovalState`** — `PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`

**`AdvanceState`** — `NOT_ELIGIBLE`, `ELIGIBLE`, `REQUESTED`, `UNDER_REVIEW`, `APPROVED`,
`PROCESSING`, `FUNDED`, `RECONCILIATION_REQUIRED`, `RECONCILED`, `REJECTED`, `CANCELLED`

### 2.3 Requests, offers, orders

```
shopping_requests
  id, reference, customer_id, status
  shopping_location_id, handoff_area
  estimated_goods_budget   int
  offer_deadline           timestamptz
  created_at / updated_at

shopping_request_items
  id, request_id, name, quantity, unit, notes
  customer_estimated_price int

shopping_offers
  id, request_id, shopper_profile_id, state
  note, expires_at, created_at
  -- denormalised snapshot of the calculated breakdown at submit time
  financials jsonb

shopping_offer_items    (offer_id, request_item_id, proposed_price)
shopping_offer_services (offer_id, service_id, fee)

shopper_orders
  id, reference, request_id, offer_id
  customer_id, shopper_profile_id
  state, shopping_location_id, handoff_area, handoff_at
  conversation_id
  created_at / updated_at

shopper_order_items
  id, order_id, request_item_id
  name, quantity, unit, notes, state
  customer_estimated_price int
  shopper_estimated_price  int
  actual_purchase_price    int   -- recorded by shopper, NOT authoritative
  approved_price           int   -- authoritative once customer approves
  final_purchase_price     int   -- set at settlement
  substitution_id          uuid null

order_substitutions
  id, order_item_id, name, quantity, price, note, photo_url, approval_state

order_extra_services
  id, order_id, service_id, name, fee, completed, requested_by

order_receipts
  id, order_id, file_url, file_name, merchant, uploaded_at

order_approvals
  id, order_id, order_item_id null, type, state
  financial_delta int          -- server-computed effect on customer total
  requested_at, expires_at, decided_at, decided_by

order_events
  id, order_id, type, actor_id, actor_role, metadata jsonb, created_at
```

**Why five price columns.** PRD §12 requires the platform to distinguish an estimate, a
requested change, an approved amount and the final purchase amount. Do not collapse
these. The item row in the UI renders whichever are present, and blank ≠ ₦0.

---

## 3. Financial model (PRD §9)

`FinancialBreakdown` is returned on offers and orders. Every field is optional in the
contract — omit what does not apply rather than sending `0`, because the UI treats a
missing field as "not applicable" and `0` as a real zero.

| Field | Meaning |
| --- | --- |
| `estimatedGoodsCost` | Customer's initial estimate of item costs |
| `actualGoodsCost` | Final approved purchase cost |
| `shopperFee` | Configured shopper service fee |
| `itemHandlingFees` | Configured per-item handling earnings/charges |
| `extraServiceFees` | Fees for separately requested preparation services |
| `deliveryFee` | Delivery cost where applicable |
| `platformFee` | Fetchit platform charge |
| `vatOrTax` | Applicable tax |
| `customerTotal` | Final amount the customer is responsible for |
| `shopperGrossEarnings` | Shopper earnings before deductions |
| `shopperCommission` | Configured shopper-side commission |
| `shopperNetEarnings` | Gross less deductions |

**Recalculation triggers.** Recompute and persist the breakdown whenever: an offer is
previewed or submitted; an item price change is *approved*; a substitution is *approved*;
an item is marked unavailable/removed; an extra service is added or removed; shopping is
completed.

Fee rules (`shopperFee`, `itemHandlingFees`, `platformFee`, `vatOrTax`) must come from
admin-editable configuration, not code constants.

---

## 4. Endpoints

Grouped as the frontend calls them. Each is `/api/v1`-prefixed and bearer-guarded unless
noted.

### 4.1 Dashboard & profile

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/shopper/onboarding` | Submits the application → `VERIFICATION_PENDING`. Body below. |
| `GET` | `/shopper/dashboard` | See shape below |
| `GET` | `/shopper/profile` | `ShopperProfile` |
| `PATCH` | `/shopper/profile` | Partial update |
| `PATCH` | `/shopper/availability` | Body `{ isOnline: boolean }` → `ShopperProfile`. Reject with `403` unless `APPROVED`. |

`GET /shopper/dashboard` → `data`:

```json
{
  "stats": {
    "todayEarnings": 12500,
    "pendingEarnings": 43000,
    "activeOrders": 2,
    "completedOrders": 61,
    "rating": 4.85
  },
  "isOnline": true,
  "accountState": "APPROVED",
  "activeOrder": { "...ShopperOrder or null" },
  "matchingRequests": ["...ShoppingRequest[]"],
  "actionableNotifications": ["...ShopperNotification[]"]
}
```

`POST /shopper/onboarding` body:

```json
{
  "displayName": "Amaka O.",
  "bio": "Six years buying for restaurants around Mile 12.",
  "phone": "+2348012345678",
  "yearsOfExperience": 6,
  "categoryIds": ["uuid", "uuid"],
  "locationIds": ["uuid"],
  "serviceIds": ["uuid"],
  "availability": [{ "weekday": "MONDAY" }, { "weekday": "SATURDAY" }]
}
```

Required: `displayName`, `bio` (min 10 chars), and at least one entry in each of
`categoryIds` and `locationIds`. `availability[].weekday` is `MONDAY`…`SUNDAY`;
`startTime`/`endTime` are optional `HH:mm` strings. Reject with `409` if the profile is
already `APPROVED`.

Verification documents and payout details are **not** part of this payload — collect them
after the application lands, mirroring the handyman documents flow.

Stats may be nested under `stats` or flattened at the top level — the frontend's
`selectShopperDashboard` accepts both. Nested is preferred.

### 4.2 Reference data

Public (no bearer required), mirroring `GET /service-categories`.

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/shopper/categories` | `ShoppingCategory[]` |
| `GET` | `/shopper/locations` | `ShoppingLocation[]` |
| `GET` | `/shopper/services` | `ExtraService[]` (with configured `fee`) |

### 4.3 Request marketplace & bidding

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/shopper/requests` | Paginated. Extra query: `locationId`, `categoryId`. |
| `GET` | `/shopper/requests/:id` | Includes `items[]` |
| `POST` | `/shopper/requests/:id/offers/preview` | Recalculate without persisting |
| `POST` | `/shopper/requests/:id/offers` | Submit the bid |
| `GET` | `/shopper/offers` | Paginated. Query: `state`. |
| `GET` | `/shopper/offers/:id` | |
| `DELETE` | `/shopper/offers/:id` | Withdraw → state `WITHDRAWN` |

**`GET /shopper/requests` matching is entirely server-side.** Filter by the shopper's
locations, categories, availability and eligibility (PRD §7). The client does not and must
not filter for eligibility. Return `403` if the shopper is not `APPROVED`.

Each row needs `earningsEstimate` — computed *for the requesting shopper* — plus
`offerDeadline`, `itemCount`, `estimatedGoodsBudget`, `shoppingLocation`, `handoffArea`,
`requestedServices`, and `hasSubmittedOffer` so the card can say "View offer" instead of
"View & bid".

**Offer body** (both `preview` and `offers`):

```json
{
  "items":    [{ "requestItemId": "uuid", "proposedPrice": 4500 }],
  "services": [{ "serviceId": "uuid", "fee": 1000 }],
  "deliveryFee": 2000,
  "note": "optional"
}
```

`fee` and `deliveryFee` are optional; omit to accept the configured value. Reject
`deliveryFee` with `422` where shopper-arranged delivery is not permitted.

Both endpoints return a `ShopperOffer` with a **fully populated `financials`**. `preview`
must be side-effect free and idempotent — the bid form calls it on every recalculate.

Validation: reject with `422` if the items do not cover every request item, if any price is
`<= 0`, or if `offerDeadline` has passed (`409`).

### 4.4 Order lifecycle

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/shopper/orders` | Paginated. Query `filter`: `active` \| `completed` \| `cancelled`. |
| `GET` | `/shopper/orders/:id` | Includes `items[]`, `extraServices[]`, `receipts[]`, `financials`, `pendingApprovals` count |
| `GET` | `/shopper/orders/:id/events` | `ShopperOrderEvent[]`, newest first |
| `POST` | `/shopper/orders/:id/accept` | `ASSIGNED` → `SHOPPER_ACCEPTED` |
| `POST` | `/shopper/orders/:id/start` | → `SHOPPING_STARTED` |
| `PATCH` | `/shopper/orders/:id/items/:itemId` | Body `{ state?: FOUND\|UNAVAILABLE\|PURCHASED, actualPurchasePrice?, notes? }` |
| `POST` | `/shopper/orders/:id/items/:itemId/price-change` | Body `{ actualPurchasePrice, reason? }` → `PendingApproval` |
| `POST` | `/shopper/orders/:id/items/:itemId/substitution` | Body `{ name, quantity, price, note?, photoUrl? }` → `PendingApproval` |
| `GET` | `/shopper/orders/:id/approvals` | `PendingApproval[]` |
| `POST` | `/shopper/orders/:id/services/:serviceId/complete` | → `ShopperOrder` |
| `POST` | `/shopper/orders/:id/receipts` | Body `{ fileUrl, fileName, merchant? }` |
| `DELETE` | `/shopper/orders/:id/receipts/:receiptId` | |
| `POST` | `/shopper/orders/:id/complete-shopping` | Submits the purchase summary |
| `POST` | `/shopper/orders/:id/ready-for-handoff` | → `READY_FOR_HANDOFF` |
| `POST` | `/shopper/orders/:id/handoff` | Body `{ code?, note?, photoUrl? }` |

**State guards.** Reject out-of-order transitions with `409` and a message the UI can show
verbatim. In particular:

- `complete-shopping` must fail while any approval is `PENDING`. The UI disables the
  button too, but the server is the gate.
- `handoff` does **not** itself complete the order. Confirm the handoff, emit
  `HANDOVER_CONFIRMED`, then complete the order only when your own conditions are met and
  emit `ORDER_COMPLETED` + `EARNINGS_RELEASED`.

**Price change semantics.** `POST .../price-change` writes `actual_purchase_price` and
creates a `PENDING` approval with a server-computed `financialDelta`. It must **not** move
`approved_price` or change `customerTotal`. Set the item to `PRICE_CHANGE_REQUESTED` and
the order to `AWAITING_APPROVAL`. On customer approval: copy to `approved_price`, item →
`PRICE_APPROVED`, recalculate the breakdown.

**Substitution semantics.** Same shape: create the `order_substitutions` row plus a
`PENDING` approval; item → `SUBSTITUTION_REQUESTED`. Only on approval does the substitute
become part of the order (PRD §15).

**Unavailable items.** `PATCH .../items/:itemId` with `state: UNAVAILABLE` never deletes
the row. Removal is the customer's decision, and it sets `REMOVED`. Reconcile unused
customer funds through the configured wallet/payment path — the shopper must never be able
to touch a customer balance (PRD §13).

**Receipts.** `POST .../receipts` takes an already-hosted `fileUrl`, exactly like
`POST /handyman/documents`. The API now stores files itself: the frontend uploads through
`src/lib/uploads.ts` → `POST /uploads` (multipart `file` + `purpose: RECEIPT`), which
answers with `{ url }`, and registers that URL here. Handyman verification documents take
the one-call route instead, `POST /handyman/documents/upload`, which stores the file and
records the document together.

### 4.5 Money

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/shopper/earnings` | `ShopperEarnings` |
| `GET` | `/shopper/wallet/transactions` | Paginated `WalletTransaction[]` |
| `GET` | `/shopper/payouts` | Paginated `Payout[]` |
| `GET` | `/shopper/advance/eligibility` | `AdvanceEligibility` |
| `POST` | `/shopper/advance/request` | Body `{ orderId, amount, reason? }` |

`GET /shopper/advance/eligibility` returns **evaluated booleans, never thresholds**:

```json
{
  "state": "ELIGIBLE",
  "maxAmount": 15000,
  "checks": [
    { "key": "kyc",        "label": "Verification approved", "passed": true },
    { "key": "orders",     "label": "Completed orders",      "passed": true,  "detail": "24 of 20" },
    { "key": "completion", "label": "Completion rate",        "passed": true,  "detail": "97%" },
    { "key": "rating",     "label": "Average rating",         "passed": false, "detail": "4.3 of 4.5" }
  ]
}
```

The PRD's example thresholds (20 orders, 95%, 4.5, no unresolved disputes, no outstanding
advance, verified payout account, active account, no risk flags) are **configuration**. The
client renders `label` + `passed` + `detail` and hardcodes nothing.

**Advance reconciliation.** PRD §21: a ₦15,000 advance against ₦13,500 approved purchases
leaves ₦1,500 to reconcile → `RECONCILIATION_REQUIRED`. If approved costs exceed the
advance, an additional-funds request may be permitted per configured rules.

### 4.6 Notifications

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/shopper/notifications` | `ShopperNotification[]` |
| `PATCH` | `/shopper/notifications/:id/read` | |

Include an in-app `href` per notification so the CTA can deep-link (e.g.
`/shopper/orders/:id/approval`).

---

## 5. Idempotency

PRD §29 requires idempotency for payment, payout, refund and advance operations. Accept an
`Idempotency-Key` header on:

- `POST /shopper/requests/:id/offers`
- `POST /shopper/orders/:id/handoff`
- `POST /shopper/orders/:id/complete-shopping`
- `POST /shopper/advance/request`
- any payout/refund mutation

Store key → response for at least 24h and replay the original response on a repeat. Tell us
once this is in and the frontend will start sending keys; it does not today.

---

## 6. Authorisation matrix

| Action | Allowed when |
| --- | --- |
| Read request feed / submit offer | `accountState = APPROVED` |
| Read own order | Shopper is assigned to it |
| Mutate order items | Assigned shopper **and** order in `SHOPPING_STARTED` / `PREPARATION` |
| Approve a price change or substitution | **Customer only** — never the shopper |
| Upload receipt | Assigned shopper, order not `COMPLETED`/`CANCELLED` |
| Request advance | Eligibility endpoint returns `ELIGIBLE` |

Return `403` (not `404`) when the caller is authenticated but not permitted, so the UI can
distinguish "not allowed" from "not built".

---

## 7. Audit events

Emit an `order_events` row for each of these, with enough `metadata` to reconstruct what
happened. The frontend renders the type and timestamp on the order Activity panel; treat
chat as coordination only, never the record.

`REQUEST_CREATED`, `OFFER_SUBMITTED`, `OFFER_ACCEPTED`, `SHOPPER_ACCEPTED`,
`SHOPPING_STARTED`, `ITEM_FOUND`, `ITEM_PRICE_CHANGED`, `PRICE_APPROVAL_REQUESTED`,
`PRICE_APPROVED`, `SUBSTITUTION_REQUESTED`, `SUBSTITUTION_APPROVED`, `ITEM_PURCHASED`,
`EXTRA_REQUEST_CREATED`, `EXTRA_SERVICE_COMPLETED`, `RECEIPT_UPLOADED`,
`SHOPPING_COMPLETED`, `READY_FOR_HANDOFF`, `HANDOVER_CONFIRMED`, `ORDER_COMPLETED`,
`EARNINGS_RELEASED`, `ADVANCE_REQUESTED`, `ADVANCE_FUNDED`, `ADVANCE_RECONCILED`

---

## 8. Suggested build order

Each step unblocks a screen that already exists.

| Step | Endpoints | Unblocks |
| --- | --- | --- |
| 1 | reference data + `/shopper/profile` + `/shopper/availability` | Availability card |
| 2 | `/shopper/dashboard` | Dashboard |
| 3 | `/shopper/requests`, `/shopper/requests/:id` | Marketplace, request detail |
| 4 | offer `preview` + `offers` | Bidding |
| 5 | `/shopper/orders`, `/shopper/orders/:id`, `/events` | Orders list & detail |
| 6 | item `PATCH`, `price-change`, `substitution`, `approvals` | Shopping checklist, approvals |
| 7 | receipts + `complete-shopping` | Receipt, summary |
| 8 | `ready-for-handoff`, `handoff` | Handoff |
| 9 | earnings / wallet / payouts / advance | Money screens (frontend pending) |

Steps 1–8 complete the order spine that is already built. Step 9's contracts and hooks
exist (`shopperService`, `use-shopper.ts`); only their screens are outstanding.

---

## 9. Frontend map

| Concern | File |
| --- | --- |
| Domain types | `src/types/shopper.ts` |
| Transport envelope | `src/types/api.ts` |
| Service layer | `src/lib/shopper.ts` |
| React Query hooks + cache keys | `src/hooks/use-shopper.ts` |
| Formatting & state→label mapping | `src/lib/shopper-adapters.ts` |
| Screens | `src/app/(dashboard)/shopper/**` |
| Shared components | `src/app/components/dashboard/shopper/**` |

Changing a response shape means changing `src/types/shopper.ts` — grep for the type name to
find every screen affected.
