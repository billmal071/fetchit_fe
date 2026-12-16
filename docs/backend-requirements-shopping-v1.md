# Backend requirements: shopping launch and handyman gaps

For the `fetchit_be` developer · 16 December 2026 · Checked against `fetchit_be` `origin/dev` at `bc9c13f`

## What we are asking for

Fetchit will lead with **personal shopping at open markets**. It is the service people need
every week. Handymen stay as a second service.

Requests, offers, and accepting and starting an order already work, and the customer screens for
them are now built. An order cannot be finished yet, though. We need, in this order:

| Phase | Outcome | Sections |
| --- | --- | --- |
| **1** | An order can go from "shopping started" to "delivered" | A1 to A7 |
| **2** | The service fits open markets and brings people back weekly | B1 to B5 |
| **3** | The handyman side is safe and useful enough to open | C1 to C6 |
| **4** | We can launch in another country without a rewrite | D |

Where this disagrees with `personal-shopper-backend.md` or `backend-feature-requirements.md`, this
document wins. Anything it does not mention is unchanged.

### Rules for every item

- Money is calculated on the server, in whole units, and the client never sends a total.
- Every state change writes an `OrderEvent` (orders) or `AuditLog` entry, and notifies the other
  person through the existing `notifications` and `push` modules.
- Use conditional updates and row locks as the offer flow does. A lost race answers `409`.
- Shopping routes stay behind `shopper_marketplace` and `shopper_orders`.
- Keep whitelist validation. The frontend sends only documented fields.

---

# A. Phase 1: finish an order

## A1. `orderId` on the shopping request

`GET /shopping-requests` and `GET /shopping-requests/:id` should return `orderId` and `orderState`
for the request's live (not cancelled) order.

**Why:** the frontend currently loads the customer's 50 latest active orders and searches them for
the matching `requestId`. Completed orders can't be found this way at all.

## A2. `GET /shopper/dashboard`

This answers 404 today. The shopper home screen now takes its status from `GET /shopper/profile`
as a workaround, but earnings and totals stay empty.

```json
{
  "todayEarnings": 0,
  "pendingEarnings": 0,
  "activeOrders": 1,
  "completedOrders": 12,
  "rating": 4.8,
  "isOnline": true,
  "accountState": "APPROVED",
  "activeOrder": null
}
```

Until payments exist, earnings are the sum of `shopperFee` on completed orders.

## A3. Working through the list

The shopper screens already call these paths.

| Endpoint | Body | Result |
| --- | --- | --- |
| `PATCH /shopper/orders/:id/items/:itemId` | `{ state: FOUND \| UNAVAILABLE \| PURCHASED, actualPurchasePrice?, notes? }` | Updated order |
| `POST /shopper/orders/:id/items/:itemId/price-change` | `{ actualPurchasePrice, reason? }` | Item `PRICE_CHANGE_REQUESTED`, creates an approval |
| `POST /shopper/orders/:id/items/:itemId/substitution` | `{ name, quantity, price, note? }` | Item `SUBSTITUTION_REQUESTED`, creates an approval |
| `GET /shopper/orders/:id/approvals` | none | Approvals for the order |

Rules:

- Prices are **per unit**, the same as `estimatedUnitPrice`.
- `PURCHASED` requires `actualPurchasePrice`.
- A price at or below the customer's estimate needs no approval.
- A substitute within the customer's `SIMILAR_UP_TO` limit needs no approval. They already agreed
  to it. Record it and notify them.
- `REFUND` items can't be substituted. They can only be marked `UNAVAILABLE`, which takes their
  cost out of the total.
- A purchase above the approved price is refused with `409`.

## A4. Customer approvals (new)

| Endpoint | Body |
| --- | --- |
| `GET /shopping-orders/:id/approvals` | none |
| `POST /shopping-orders/:id/approvals/:approvalId/approve` | none |
| `POST /shopping-orders/:id/approvals/:approvalId/reject` | none |

```json
{
  "id": "uuid",
  "orderId": "uuid",
  "itemId": "uuid",
  "type": "PRICE_CHANGE",
  "state": "PENDING",
  "requestedAt": "2026-12-16T10:00:00.000Z",
  "expiresAt": "2026-12-16T10:10:00.000Z",
  "oldUnitPrice": 4500,
  "newUnitPrice": 5200,
  "substitute": null,
  "financialDelta": 1400,
  "newCustomerTotal": 14109
}
```

- `type` is `PRICE_CHANGE` or `SUBSTITUTION`. A substitution fills
  `substitute: { name, quantity, unitPrice, note }`.
- The shopper is standing in a market, so this must be fast: send a push straight away, and let
  approvals expire after a configurable time (suggested: 10 minutes). **An expired approval counts
  as rejected**, and the item is left out.
- The order is `AWAITING_APPROVAL` while any approval is pending, then returns to
  `SHOPPING_STARTED`. The shopper can keep working on other items meanwhile.

## A5. Receipt and final total

| Endpoint | Body | Notes |
| --- | --- | --- |
| `POST /shopper/orders/:id/receipts` | multipart `file`, `merchant?` | Private storage and signed URLs, as for handyman documents. **Not** a URL from the client: the current frontend sends `fileUrl`, and we will change it |
| `DELETE /shopper/orders/:id/receipts/:receiptId` | none | Until shopping is completed |
| `POST /shopper/orders/:id/complete-shopping` | none | Every item must be `PURCHASED`, `UNAVAILABLE` or `REMOVED` |

- Many open-market sellers give no receipt. Accept a photo of the goods with the recorded prices,
  and require at least one photo of either kind.
- `complete-shopping` sets `finalPurchasePrice` and returns final `financials` with
  `actualGoodsCost`, `customerTotal` and `refundDue` (or `balanceDue`).

## A6. Handoff

| Endpoint | Body | Notes |
| --- | --- | --- |
| `POST /shopper/orders/:id/ready-for-handoff` | none | Order becomes `READY_FOR_HANDOFF` |
| `POST /shopper/orders/:id/handoff` | `{ code }` | Order becomes `COMPLETED` |

- The customer sees a 4-digit code on their order (`handoffCode`, customer responses only). The
  shopper enters it at the door. Limit wrong attempts.
- **The shopper needs the address to deliver.** Today they only ever see `handoffArea`. Return the
  full address, the customer's phone and the delivery note once the order reaches
  `SHOPPING_STARTED`, and hide them again after completion. Show the customer the shopper's phone
  for the same period.

## A7. Payment, recorded by hand at first

Orders are unpaid today, so a shopper would be spending their own money. For the pilot:

- Add `paymentStatus`: `UNPAID`, `PAID`, `REFUND_DUE`, `SETTLED`.
- `POST /admin/shopping-orders/:id/payments` with `{ kind: PAYMENT | REFUND | SHOPPER_PAYOUT, amount, reference }`,
  audited and idempotent on `reference`.
- `POST /shopper/orders/:id/start` refuses with `409 ORDER_NOT_PAID` until the order is `PAID`.
  Put this behind a config setting.
- The amount to collect is `customerTotal + priceBuffer`. Unused money is refunded after A5.
- `GET /admin/shopping-orders` and `/:id`, with filters for state and payment status.

Put the payment step behind an interface, so a payment provider can replace manual entry.

---

# B. Phase 2: fit open markets, and bring people back

## B1. Make `brand` and `size` optional

Tomatoes have no brand. The API requires both, so the frontend sends the word `"Any"` when they
are blank. Make both nullable, and turn existing `"Any"` values into null. We will then stop
sending it.

## B2. Food preparation as a paid service

**This is our main difference from other delivery apps:** food arrives washed, cut and ready to
cook. The `extra_services` table exists but is empty, and a request can't include a service.

- Seed services, with the fees to be confirmed by the owner: wash and cut meat, clean and cut fish,
  pick beans, wash and chop vegetables, peel and cut yam, grind pepper.
- Add `serviceIds?: string[]` to each item in `POST /shopping-requests`.
- Return `requestedServices: [{ id, name, fee }]` on items, and `extraServiceFees` as its own line
  in estimates, offers and orders. Copy the fee at the time of posting.
- Match the request only to shoppers who offer **all** the requested services.
- `POST /shopper/orders/:id/services/:serviceId/complete` marks it done. The state is `PREPARATION`.

## B3. Delivery slots

A customer can't say when they want their shopping, and the 30-minute bidding window assumes
everyone is in a hurry.

- `GET /shopping-slots?locationId=` returns `{ id, startsAt, endsAt, orderBy, available }`.
- `POST /shopping-requests` takes an optional `slotId`. Bidding then closes at `orderBy`.
- Admins set slots and capacity for each market, for example Wednesday and Saturday mornings. One
  shopper can then serve several customers in one trip, which lowers the cost of each delivery.

## B4. Repeat lists

"Shop this list again" already works in the frontend by copying an old request. For weekly use:

- `POST /shopping-schedules` with `{ requestId, weekday, slotId? }`, plus list, pause and delete.
- A job creates a **draft** the day before and asks the customer to confirm it. Never place an
  order automatically, because market prices change.

## B5. Smaller items

- `POST /shopping-requests/estimate`: the same body as create, with nothing saved. It lets
  customers see delivery, service charge and VAT before posting.
- Nested validation errors: for a bad field inside `items`, the `details` message comes back empty
  because `CustomValidationPipe` reads only top-level constraints. Return the path and message,
  for example `items[2].quantity`.
- A minimum order value in `shopping_config`, with error code `ORDER_BELOW_MINIMUM`.
- Reviews for shoppers: see C2. One implementation should serve both.

---

# C. Phase 3: handyman gaps

## Already fixed

We rechecked `dev`. These earlier problems are **done** and need nothing more: contact details
shown in the job feed, two applications accepted at once, applying outside your category, users
changing their own status, joining other people's socket rooms, and one side closing a job alone.

## C1. Show handymen only jobs they can do

`browseOpenRequests` still filters on `status = OPEN` only, so every verified handyman sees every
job. `applyToRequest` then refuses jobs outside their trade, so they see jobs they can't apply for.

- Filter by the handyman's categories, and leave out jobs they have already applied to.
- Add `serviceRadiusKm` to the handyman profile (default 10) and filter by distance. Both sides
  already store coordinates.
- Return `distanceKm`, sort nearest first, and allow `?categoryId=`.
- A handyman with no coordinates sees jobs in their trade, with `distanceKm: null`.

## C2. Reviews

There is no review model, so customers have nothing to judge a handyman or shopper by.

- `POST /service-requests/:id/review` and `POST /shopping-orders/:id/review` with
  `{ stars: 1-5, comment? }`. Only the customer, only once, only after completion.
- Public `GET /handymen/:id/reviews` and `GET /shoppers/:id/reviews`.
- Return `rating`, `ratingCount` and `completedJobs` on the handyman profile inside applications.
- Admins can hide a review, with a reason.

## C3. Notifications for handyman jobs

`ServiceRequestEventsListener` only writes log lines. Nobody is told anything. The notification
and push modules built for shoppers can be reused:

| Event | Tell |
| --- | --- |
| New job matching trade and area | Matching handymen |
| New application | Customer (no event exists yet) |
| Application accepted or declined | Handyman |
| Job marked done | Customer |
| Job confirmed or cancelled | The other person |
| Handyman backs out | Customer |

Links: `/customer/requests/:id` for customers and `/handymen/services` for handymen.

## C4. Chat

One conversation for each handyman job and each shopping order, open from acceptance until
completion. Store messages (`conversationId`, `senderId`, `body`, `readAt`), deliver them with
`emitToUser`, and check on every call that the sender belongs to the conversation.

Price changes and substitutions must go through A4, never through chat.

## C5. Reduce the categories on offer

We are launching with few handymen, and a customer who posts and hears nothing won't come back.
Keep Plumbing, Electrical, AC/HVAC and Cleaning. Add **Generator repair**.

- Set `isActive: false` for Roofing, Tiling, Painting, Carpentry, Furniture Assembly, Engineer and
  General Maintenance. `PATCH /service-categories/:id` already supports this.
- Update `prisma/seed.ts` to match.
- `POST /service-requests` should refuse an inactive category. We found no such check.

## C6. Jobs that nobody answers

`OPEN` handyman jobs never expire. Add `expiresAt` (default 3 days) and an `EXPIRED` status, tell
the customer, and let them repost. Tell admins about any job with no application after 2 hours, so
that someone can find a handyman by phone.

---

# D. Ready for other countries

Not a launch task. Please apply it to any table you touch above, because it is costly to add later.

- **Currency:** add `currency` (ISO code, default `NGN`) to requests, offers, orders, extra
  services, configuration and payments. Amounts have no currency today.
- **Country:** add `countryCode` (default `NG`) to shopping locations, and make `shopping_config`
  one row per country. It is a single row (`id = 1`) now.
- **Rules:** VAT, fees, minimum order, ID document types and phone formats come from country
  configuration.
- **Time:** store UTC, and keep a `timezone` on each market for slots and "today's earnings".

---

# E. Gaps found in the button and link check

The frontend shows a plain "not available yet" message for these until the API has them.

- **Newsletter:** `POST /newsletter` taking only `{ email }`. `POST /waitlist` needs a full name, city
  and role, so the landing page form had nowhere to send an email address and has been removed.
- **Shopper wallet:** `GET /shopper/wallet` with the balance, recent earnings and payouts. The wallet
  page has nothing to show yet.
- **Search:** a `q` parameter on `/service-requests`, `/shopping-requests`, `/shopper/requests`,
  `/handyman/service-requests` and `/handyman/service-requests/browse`. The header search can only
  look through the latest 100 results now.
- **Handyman earnings:** `GET /handyman/dashboard` sends only `ongoingCount` and `completedCount`.
  Add `stats.totalEarnings`, the sum of `proposedRate` on the accepted applications of completed jobs.
  The app shows "—" until then.
- **Shopper ID documents:** the application form asks for an ID, a selfie and bank details, but
  `POST /shopper/onboarding` accepts none of them, so an admin approves shoppers without seeing any
  ID. Add an upload like `POST /handyman/documents/upload`, shown on the admin review page.
- **Job location:** `POST /service-requests` requires `latitude` and `longitude`, so a customer who
  doesn't share their location can't post a job. Make them optional, or look them up from the address.
- **Hide a finished job:** somewhere to save that a handyman hid a completed job. It comes back on
  reload now.

---

# Numbers we need to see

Add `GET /admin/metrics?from=&to=&locationId=`. These decide whether we expand, and a future buyer
will ask for them.

- Share of shopping requests with an offer within 10 minutes, and share with none
- Share of requests that become completed orders
- Customers who order again within 14 days
- Average order value, and what Fetchit keeps on each order
- Share of handyman jobs with an application within an hour

# Decisions for the owner

1. The fee for each food preparation service (B2).
2. The launch area, market, delivery days and minimum order (B3, B5).
3. How customers pay during the pilot, and into which business account (A7).
4. Whether sharing phone numbers during an order is acceptable (A6). It makes delivery work, but
   also makes it easier to deal outside the app.
