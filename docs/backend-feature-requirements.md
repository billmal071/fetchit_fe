# Fetchit — Backend Feature Requirements

Status: draft for the backend team · Updated 2026-10-14 · Target repo: `fetchit_be`

**Launch order**

| Phase | Scope |
| --- | --- |
| **1 — Handyman launch** | Everything in Part A. No in-app payments needed. |
| **2 — Personal shoppers** | Part B (non-money features). |
| **Deferred** | Payments, wallet, escrow, payouts, subscription billing — **to be discussed** (Part C). |

> **Relationship to `docs/personal-shopper-backend.md`.** That file specifies the shopper
> order lifecycle in detail. Where the two disagree, **this document wins** — see §B9.

---

## 0. What exists today (`fetchit_be`, local `main`)

Stack: NestJS 10, Prisma 5, PostgreSQL, Redis cache, BullMQ (email jobs only), Socket.IO
gateway, pluggable object storage (S3-compatible / R2; Cloudinary on `origin/dev`).

| Area | Status |
| --- | --- |
| Auth (local + Google, refresh tokens, email verification, password reset) | ✅ Done |
| Users, roles (`ADMIN`, `CUSTOMER`, `PERSONAL_SHOPPER`, `HANDYMAN`), onboarding | ✅ Done |
| Handyman profile, categories, document upload, admin verification | ✅ Done |
| Browse/apply blocked unless handyman is `VERIFIED` | ✅ Done |
| Service requests: customer posts, handyman applies with `proposedRate`, customer accepts, start/complete | ✅ Done |
| Audit log table | ✅ Done |
| Socket.IO gateway (rooms, `emitToUser`) | ✅ Plumbing only |
| `GET /handyman/service-requests/browse` filtering | ⚠️ Returns **every** `OPEN` request — no category or distance filter |
| Cancellation | ⚠️ Customer only, no reason, no record of who cancelled; handyman cannot cancel after assignment |
| Handyman dashboard stats | ⚠️ Only `ongoingCount`, `completedCount` |
| Ratings & reviews | ❌ |
| Chat | ❌ |
| Notifications (in-app / push / SMS) | ❌ Email only |
| Handyman subscriptions | ❌ |
| Personal shopper features | ❌ Only the role enum exists |
| Payments / wallet | ❌ Deferred |

Local `main` is ~10 commits behind `origin/dev` (storage/env work, no schema changes).
**Branch new work from `dev`.**

## 0.1 Bugs and risks found in the current code — fix before launch

Found by reading `fetchit_be` (local `main`, 2026-10-14). Paths are relative to `src/`.
**P0** = security or data-integrity, fix first. **P1** = wrong behaviour users will hit.
**P2** = hardening.

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| 1 | **P0** | `gateways/events.gateway.ts:81` (`join-room`) | Any logged-in user can join **any** room name, including `user:<someone-else's-id>`, and then receives that user's private events. Harmless today, but every notification and chat message built on `emitToUser` would leak. | Remove free-form `join-room`, or whitelist room patterns and check membership (e.g. user is a participant of that service request) before joining. Also stop accepting anonymous connections. |
| 2 | **P0** | `modules/handyman/handyman.service.ts:393-406` (`browseOpenRequests`) | Every verified handyman sees **every** open request **with the customer's email and phone number**. Privacy leak and makes scraping customer contacts trivial. | Return only `id`, `username`, `avatar` for the customer in the feed. Reveal phone after acceptance (§A8). Combine with category + radius filtering (§A1). |
| 3 | **P0** | `modules/service-requests/service-requests.service.ts:214-277` (`acceptApplication`) | Race condition despite the "Fix #1" comment: the `status === OPEN` check runs **outside** the transaction. Two accepts at the same time both pass, the second overwrites `assignedHandymanId`, and **two applications end up `ACCEPTED`**. | Inside an interactive transaction, update the request with `where: { id, status: OPEN }` (conditional update) and abort if 0 rows changed; then accept/reject applications. |
| 4 | **P0** | `modules/users/dto/update-user.dto.ts:21` + `users.controller.ts:111` (`PATCH /users/me`) | `status` is accepted on the **self-service** update endpoint, so a user can change their own account status. Status is an admin control (suspension). | Split DTOs: `UpdateMeDto` (username, phone, avatar) vs. admin-only `AdminUpdateUserDto` (status). |
| 5 | P1 | `service-requests.service.ts:235-243` (`acceptApplication`) | Does not check the application's own status — a `WITHDRAWN` or `REJECTED` application can be accepted. | Require `application.status === PENDING`. |
| 6 | P1 | `service-requests.service.ts:279-309` (`rejectApplication`) | Can reject the **already accepted** application. The request stays `ASSIGNED` to a handyman whose application now says `REJECTED`. | Only allow rejecting `PENDING` applications while the request is `OPEN`. |
| 7 | P1 | `service-requests.service.ts:198-210` (`getApplications`) and `:115-125` (`findOne`) | Customer sees **every applicant's** email and phone before choosing anyone. | Show contact details only for the accepted handyman. |
| 8 | P1 | `handyman.service.ts:418-452` (`applyToRequest`) | A handyman can apply to requests outside their categories (e.g. a plumber applying for electrical work). | Require `request.categoryId` ∈ handyman categories (and within radius, §A1). |
| 9 | P1 | `service-requests.service.ts:163-185` (`cancel`) | Customer can cancel even while `IN_PROGRESS`; no reason stored; who cancelled not stored; accepted application left as `ACCEPTED`; **no event emitted**, so the handyman is never told. | §A3: reason, `cancelledBy`, update application status, emit `SERVICE_REQUEST_CANCELLED`. |
| 10 | P1 | `handyman.service.ts:490-523` (`completeRequest`) vs. `service-requests.service.ts:311-337` (`confirmCompletion`) | Handyman marking complete sets `COMPLETED` immediately, so the customer's confirmation step is skipped and can never run. Either side can close the job alone. | Handyman → `AWAITING_CONFIRMATION`; customer confirms (or auto-confirm after N hours, §A2). |
| 11 | P1 | — | No way for a handyman to **withdraw** an application (`ApplicationStatus.WITHDRAWN` exists but no endpoint) or to **cancel** an assigned job. | §A3. |
| 12 | P1 | `auth/auth.service.ts:147` (`updateRefreshToken`) | One `refreshToken` column per user: **logging in on a second device logs out the first**. Users with phone + laptop will keep getting logged out. | `RefreshSession` table (one row per device), rotate per session, logout per session or all. |
| 13 | P2 | `auth/auth.service.ts:67-97` (`login`) | Login does not check `status`; a suspended user still receives tokens (they are rejected later by `jwt.strategy.ts:40`, giving a confusing error). Same for refresh. | Reject non-`ACTIVE` users at login/refresh with a clear `ACCOUNT_SUSPENDED` error. |
| 14 | P2 | `service-requests/dto/create-service-request.dto.ts:60-70` | `latitude`/`longitude` optional and not range-checked, so location matching can't work reliably. | Required; `@Min(-90) @Max(90)` / `@Min(-180) @Max(180)` (§A1). |
| 15 | P2 | `handyman.service.ts:66-91` (`getDashboard`) | Stats are only `ongoingCount` and `completedCount`; two sequential count queries. | §A5. |
| 18 | P1 | `modules/users/dto/user-response.dto.ts` | `users.onboarded_at` exists and is set by `POST /users/onboard`, but `UserResponseDto` doesn't `@Expose()` it. The frontend can't tell "new account" from "chose to stay a customer", so it guesses from `lastLoginAt` and a browser marker — which is how new accounts have skipped the role picker. | Add `@Expose() onboardedAt?: Date` to `UserResponseDto`. The frontend already uses it when present (`src/lib/onboarding.ts`). |
| 16 | **P0** | `handyman.service.ts:200-211` (`uploadDocument`, `POST /handyman/documents`) + `dto/upload-document.dto.ts:18` | Legacy endpoint saves **any URL the client sends** as a verification document. It bypasses all upload checks: a handyman can submit someone else's ID image, or a link to a malicious page that an admin then opens during review. It also doesn't block changes while documents are under review. | Remove the endpoint (the safe `POST /handyman/documents/upload` replaces it), or restrict it to admin use. §A20. |
| 17 | **P0** | `storage/providers/s3-compatible-storage.provider.ts:99`, `local-storage.provider.ts:63`, `HandymanDocument.fileUrl` | Uploaded files get a **permanent public URL** (public bucket domain / `STORAGE_PUBLIC_BASE_URL`), and that URL is stored in the database. **Government IDs, selfies and proof of address are viewable by anyone who has or guesses the link**, forever. | Private bucket; store the **key**, not a URL; serve through short-lived signed URLs only to the owner and admins. §A20. |

Missing features that block launch are covered in Part A; the table above is only defects
in code that already exists.

### Cross-cutting rules (apply to everything below)

- Every state-changing endpoint writes an `AuditLog` entry.
- Every state-changing endpoint that can be retried accepts an `Idempotency-Key` header.
- Anything that affects pricing, limits or eligibility is **admin-editable config**,
  never a code constant.
- Reuse existing patterns: repositories in `src/database/repositories`, domain events in
  `src/common/events`, BullMQ queues in `src/jobs`.

---

# Part A — Phase 1: Handyman launch

**Business model:** customers pay handymen **directly, outside the app**. Fetchit earns from
a **monthly or annual subscription** paid by handymen. The app never holds money for
handyman jobs.

## Phase 1 MVP scope

The smallest set that gives a working, safe handyman marketplace. Everything marked
**Post-launch** is specified in this document but must not block the launch.

### Must have (launch blockers)

| # | Item | Section |
| --- | --- | --- |
| 1 | Fix bugs #1–#12, #16, #17, #18 | §0.1 |
| 2 | Phone number verification (SMS OTP) | §A13 |
| 3 | Address search → coordinates, saved addresses | §A14 |
| 4 | Location + category matching on browse and apply; customer handyman search | §A1 |
| 5 | Photos on job requests; request expiry | §A15 |
| 6 | Handyman online/offline switch; portfolio photos | §A16 |
| 7 | Cancellation by both sides with reason; withdraw application | §A3 |
| 8 | Customer confirms completion (auto-confirm after N hours); `agreedAmount` | §A2 (MVP part) |
| 9 | Chat per job; phone revealed after acceptance | §A8 |
| 10 | Reviews (stars + comment) and stats | §A4, §A5 |
| 11 | Notifications: in-app + email for all phase-1 events; **SMS only** for "application accepted" and "new job near you" | §A10 (MVP part) |
| 12 | Subscription plans + records, manual admin activation, `subscriptionEnforced = false` | §A7 |
| 13 | Admin: reports queue, suspend/reactivate, dashboard numbers, request oversight | §A9 (MVP part), §A11 |
| 14 | Account deletion, terms/privacy consent records | §A17 |
| 15 | Support contact form / tickets | §A18 |
| 16 | Operations: error tracking, backups, staging, monitoring | §A19 |
| 17 | File upload security (private storage, signed URLs, re-encoding, scanning) — fix bugs #16, #17 | §A20 |

### Post-launch (specified, not blocking)

- Inspection-first quotes and final quote flow (§A2)
- Before/after job photos by the handyman (§A2)
- Emergency requests and guarantee callbacks (§A6)
- Handyman replies to reviews (§A4)
- Automatic strikes and sanctions — admins suspend manually at launch (§A9)
- Preferred-handyman first refusal (§A1)
- Push notifications (FCM) and per-channel preferences (§A10)
- Subscription billing through a payment provider (Part C)
- Re-verification requests (§A9)

## A1. Location-based matching

Handymen should only see jobs they can do, near them.

- `HandymanProfile` already has `latitude`, `longitude`. Add
  `serviceRadiusKm Int @default(10)` (admin sets min/max).
- `ServiceRequest` already has `latitude`, `longitude`. **Make them required** on create
  (frontend sends a map pin / geocoded address). Add `area String` (LGA/district) for display.
- `GET /handyman/service-requests/browse` must return only requests where:
  - `status = OPEN`
  - `categoryId` ∈ the handyman's categories
  - distance(request, handyman) ≤ `serviceRadiusKm`
  - the handyman has not already applied
  - Sort: emergency first (§A6), then nearest, then newest. Include `distanceKm` in the response.
- Distance: start with a Haversine query in SQL; move to PostGIS if volume needs it.
- **Customer side:** `GET /handymen?categoryId=&lat=&lng=` — browse verified, subscribed
  handymen near a location with rating, completed jobs, completion rate, years of experience.
  `GET /handymen/:id` — public profile (no phone/email).
- **Direct request:** `POST /service-requests` accepts optional `preferredHandymanId`; that
  handyman gets first refusal for N minutes (config) before the request goes to the open feed.

## A2. Quotes and job flow

Current flow (apply with `proposedRate` → accept → start → complete) stays. Additions:

- **Inspection option:** application gets `quoteType: FIXED | INSPECTION_FIRST` and optional
  `inspectionFee`. With `INSPECTION_FIRST`, after inspection the handyman submits a final quote
  (`POST /handyman/service-requests/:id/quote { amount, description }`); the customer accepts
  or declines (`PATCH /service-requests/:id/quote/accept|decline`). Declined → job closes as
  `CANCELLED` with reason `QUOTE_DECLINED`.
- **Job photos:** handyman can attach before/after photos (`POST .../photos`), using the
  existing storage module. Shown on completion and used in disputes.
- **Completion confirmation:** handyman marks complete → customer confirms
  (`PATCH /service-requests/:id/confirm-completion`) or raises an issue. Auto-confirm after
  `autoConfirmCompletionHours` (config, e.g. 48) via a BullMQ delayed job.
- `agreedAmount` stored on the request when a quote/rate is accepted — informational only
  (money moves outside the app) but used for stats.

## A3. Cancellation (both sides)

Add to `ServiceRequest`: `cancelledById`, `cancelledByRole (CUSTOMER | HANDYMAN | ADMIN)`,
`cancellationReason (enum)`, `cancellationNote`.

- Customer: `PATCH /service-requests/:id/cancel { reason, note? }` — allowed until `IN_PROGRESS`.
- Handyman: `PATCH /handyman/service-requests/:id/cancel { reason, note? }` — allowed while
  `ASSIGNED`. The request **returns to `OPEN`** (keep history in a `ServiceRequestEvent` table)
  and counts against the handyman's completion rate.
- Handyman: `DELETE /handyman/applications/:id` — withdraw a pending application
  (`ApplicationStatus.WITHDRAWN` already exists).
- Repeated handyman cancellations → strikes (§A9).

## A4. Ratings and reviews

```prisma
model Review {
  id               String   @id @default(uuid())
  serviceRequestId String?  @unique @map("service_request_id")  // handyman job
  shoppingOrderId  String?  @unique @map("shopping_order_id")   // phase 2
  reviewerId       String   @map("reviewer_id")                 // customer
  revieweeId       String   @map("reviewee_id")                 // handyman/shopper user
  stars            Int                                          // 1–5
  comment          String?  @db.Text
  isHidden         Boolean  @default(false) @map("is_hidden")   // admin moderation
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")
  @@index([revieweeId])
  @@map("reviews")
}
```

- `POST /service-requests/:id/review { stars, comment? }` — customer only, only when
  `COMPLETED`, one per job, editable for 24 h.
- Cache `rating Decimal(3,2)` and `ratingCount Int` on `HandymanProfile`; recompute on write.
- `GET /handymen/:id/reviews` (paginated, public).
- Handyman may post one public reply per review (`POST /handyman/reviews/:id/reply`).
- Admin: hide/unhide reviews with a reason.

## A5. Stats

**Handyman dashboard** (extend `GET /handyman/dashboard`):

| Field | Meaning |
| --- | --- |
| `ongoingCount` | ✅ exists |
| `completedCount` | ✅ exists |
| `cancelledCount` | Jobs cancelled **by the handyman** |
| `completionRate` | completed / (completed + cancelledByHandyman) |
| `totalReportedEarnings` | Σ `agreedAmount` of completed jobs (informational) |
| `thisMonthEarnings` | Same, current month |
| `rating`, `ratingCount` | §A4 |
| `pendingApplications` | Count |
| `subscription` | `{ status, planName, currentPeriodEnd }` (§A7) |

**Customer stats** (`GET /users/me/stats`): `jobsCompleted`, `jobsCancelled`,
`totalReportedSpend` (Σ `agreedAmount`).

**Public handyman profile:** rating, ratingCount, completedCount, completionRate,
yearsOfExperience, member since.

## A6. Emergency requests and guarantee

- `ServiceRequest.isEmergency Boolean` — shown first in feeds, pushed immediately to matching
  online handymen, badge in UI. Admin can configure which categories allow emergency.
- **Guarantee / callback:** within `guaranteeDays` (config, e.g. 7) after completion, the
  customer can open a callback: `POST /service-requests/:id/callback { description, photos }`.
  Notifies the handyman; track `resolved | unresolved`. Unresolved callbacks count as strikes
  and are visible to admin.

## A7. Subscriptions (gating now, billing later)

Payment collection is deferred (Part C), but the **subscription model and gating** are needed
at launch so admins can activate handymen manually (e.g. after a bank transfer).

```prisma
enum SubscriptionInterval { MONTHLY ANNUAL }
enum SubscriptionStatus   { TRIAL ACTIVE PAST_DUE CANCELLED EXPIRED }

model SubscriptionPlan {
  id        String               @id @default(uuid())
  name      String
  interval  SubscriptionInterval
  price     Decimal              @db.Decimal(12, 2)
  isActive  Boolean              @default(true)
  @@map("subscription_plans")
}

model HandymanSubscription {
  id                 String             @id @default(uuid())
  handymanProfileId  String             @map("handyman_profile_id")
  planId             String             @map("plan_id")
  status             SubscriptionStatus
  currentPeriodStart DateTime           @map("current_period_start")
  currentPeriodEnd   DateTime           @map("current_period_end")
  activatedById      String?            @map("activated_by_id")   // admin, while billing is manual
  paymentReference   String?            @map("payment_reference") // manual ref now, provider ref later
  createdAt          DateTime           @default(now()) @map("created_at")
  @@index([handymanProfileId, status])
  @@map("handyman_subscriptions")
}
```

- **Gate:** `browse` and `apply` require `VERIFIED` **and** a subscription in
  `TRIAL | ACTIVE` (or `PAST_DUE` within `graceDays`). Otherwise `403` with error code
  `SUBSCRIPTION_REQUIRED`.
- Config flag `subscriptionEnforced` (default **false** at launch) so you can run a free
  period to build supply, then switch on.
- Optional free trial: `trialDays` config, started automatically on verification.
- Daily job: move expired subscriptions to `PAST_DUE` → `EXPIRED`; send reminders at
  7 days, 1 day before expiry.
- Endpoints: `GET /subscription-plans` (public), `GET /handyman/subscription`.
- Admin: CRUD plans; `POST /admin/handymen/:id/subscription` (activate/extend manually with
  reference); list subscribers and expiring soon.

## A8. Chat and contact

Handymen are paid directly, so the customer and handyman **need** to talk. Unlike shoppers,
leakage is not a revenue risk (subscription model).

- In-app chat per service request, opened when an application is accepted. `Message` table
  (`conversationId`, `senderId`, `body`, `attachmentUrl`, `readAt`), delivered over the
  existing Socket.IO gateway; REST endpoints for history and unread counts.
- Pre-acceptance: customer can message an applicant to ask questions (limited thread).
- Phone number revealed to both sides **after acceptance** (config flag in case you later
  prefer masking).
- Customer address: show only `area` before acceptance; full address after acceptance.

## A9. Trust and safety

- `POST /reports { targetUserId, serviceRequestId?, reason, details, photos? }` — customers
  and handymen can report each other; admin review queue.
- `strikes` on `HandymanProfile`; sources: handyman cancellations, unresolved callbacks,
  upheld reports. Thresholds (config) → warning → lower feed priority → suspension.
- Admin: suspend/reactivate users with reason (uses existing `UserStatus.SUSPENDED`),
  view a user's history (jobs, reports, strikes, reviews).
- Re-verification: admin can require a handyman to re-upload documents.

## A10. Notifications

New `notifications` module.

- `Notification` table (`userId`, `type`, `title`, `body`, `data Json`, `readAt`).
- Channels: in-app (socket + list endpoint), **push (FCM)**, email (existing), **SMS**
  for critical events. Queued via BullMQ (reuse the email queue pattern).
- `DeviceToken` table + `POST /notifications/devices`.
- User preferences per channel (`GET/PATCH /notifications/preferences`).
- Phase 1 events: new matching job (handyman), new application / quote (customer),
  application accepted/rejected, job started/completed, cancellation, new message,
  review received, callback opened, verification approved/rejected, subscription expiring/
  expired.

## A11. Admin (phase 1)

Existing: handyman verification, service categories. Add:

- Dashboard: users by role, verified handymen, active subscriptions, requests by status,
  completion/cancellation rates, top categories and areas.
- Service request oversight: list/filter, view history, admin-cancel with reason.
- Reviews moderation, reports queue, strikes, suspensions (§A4, §A9).
- Subscription management (§A7).
- `PlatformConfig` editor for all config keys in this doc (versioned, audited).

## A12. Phase 1 build order

MVP (in order):

0. **Fix the P0 and P1 bugs in §0.1** — especially #1–#4, #16, #17 (security, ID document
   exposure, double-assignment), then the rest of upload security (§A20).
1. Operations baseline: error tracking, backups, staging (§A19) — set up before real users.
2. Phone OTP verification (§A13).
3. Addresses + geocoding (§A14), then matching: required coordinates, category + radius
   filtering on browse/apply, customer handyman search (§A1).
4. Request photos + expiry (§A15); online/offline + portfolio (§A16).
5. Cancellation both sides + withdraw application (§A3).
6. Notifications foundation: in-app + email + SMS for two events (§A10) — everything after
   this emits notifications.
7. Chat (§A8).
8. Completion confirmation + auto-confirm (§A2).
9. Reviews + stats (§A4, §A5).
10. Subscription model + manual activation, `subscriptionEnforced=false` (§A7).
11. Admin: reports, suspend, dashboard, request oversight (§A9, §A11).
12. Account deletion + consent (§A17); support tickets (§A18).

Post-launch: quotes/inspection and job photos (§A2), emergency + guarantee (§A6), review
replies, automatic strikes, preferred handyman, push notifications, subscription billing.

## A13. Phone number verification

- `User.phoneVerified Boolean @default(false)`, `phoneVerifiedAt DateTime?`.
- Phone stored in E.164 format (`+234…`); validate Nigerian numbers.
- `POST /auth/phone/send-otp { phone }` → 6-digit code by SMS (provider: Termii, Africa's
  Talking or similar). Store a **hash** of the code in `PhoneVerification` (`userId`, `phone`,
  `codeHash`, `expiresAt` ~10 min, `attempts`).
- `POST /auth/phone/verify-otp { phone, code }` → sets `phoneVerified`.
- Limits: max 5 attempts per code; resend cooldown 60 s; max 5 sends per phone per day
  (SMS costs money and is a fraud target).
- Phone must be unique among verified users.
- **Gate:** customers need a verified phone to post a request; handymen need one to submit
  documents for verification. Changing phone resets `phoneVerified`.

## A14. Addresses and geocoding

- `Address` model: `userId`, `label` ("Home", "Office"), `text`, `area` (LGA/district),
  `latitude`, `longitude`, `landmark` (important in Lagos), `isDefault`.
- Endpoints: `GET/POST/PATCH/DELETE /users/me/addresses`.
- Geocoding: frontend uses Google Places autocomplete (or similar) and sends coordinates;
  backend re-validates with reverse geocoding (or at minimum range-checks and confirms the
  point is in a supported area).
- `POST /service-requests` takes `addressId` (or a one-off address) instead of free-text
  `location`; request stores a snapshot of the address so later edits don't change old jobs.
- Supported launch area as config (polygon or list of LGAs); outside → `422` "Not available
  in your area yet" + optional waitlist sign-up (existing `waitlist` module).
- Handyman `location`/`latitude`/`longitude` set the same way at profile completion.

## A15. Request photos and expiry

- Customers attach up to 5 photos to a request (`POST /service-requests/:id/photos` or in the
  create payload), using the existing storage module; images only, size limit from config.
- `ServiceRequest.expiresAt` = createdAt + `requestExpiryDays` (config, e.g. 3).
- Daily/hourly BullMQ job: `OPEN` requests past `expiresAt` → status `EXPIRED` (new enum
  value), pending applications → `REJECTED`, customer notified with a "Repost" action
  (`POST /service-requests/:id/repost` creates a copy).
- Expired requests don't count as cancellations in any stats.

## A16. Handyman availability and portfolio

- `HandymanProfile.isAvailable Boolean @default(true)` +
  `PATCH /handyman/availability { isAvailable }`. Unavailable handymen don't receive
  new-job notifications and are hidden from customer search; they can still finish
  assigned jobs.
- Portfolio: `HandymanPortfolioItem` (`handymanProfileId`, `imageUrl`, `caption`,
  `categoryId?`), max ~12 items; `POST/DELETE /handyman/portfolio`; shown on the public
  profile. Admin can remove items.

## A17. Account deletion and consent (NDPA 2023)

See also `docs/compliance-and-trust-checklist.md` for policies, consent types (marketing,
location, ID verification), retention schedule and the frontend/legal side.

- `UserConsent` table: `userId`, `document` (`TERMS` | `PRIVACY`), `version`, `acceptedAt`,
  `ipAddress`. Registration requires accepting the current versions; when a version changes,
  users must re-accept on next login (`409 CONSENT_REQUIRED`).
- `DELETE /users/me` — self-service account deletion:
  - blocked while the user has `ASSIGNED`/`IN_PROGRESS` jobs;
  - soft-delete + anonymise personal data (name, email, phone, avatar, addresses, documents
    in storage); keep reviews and audit records with an anonymised reference;
  - revoke all sessions.
- `GET /users/me/export` — personal data export (JSON) on request.
- Document retention: delete rejected/old identity documents after a configured period.

## A18. Support

- `SupportTicket` (`userId`, `serviceRequestId?`, `category` (`ACCOUNT` | `JOB` |
  `SUBSCRIPTION` | `OTHER`), `subject`, `message`, `status` (`OPEN` | `IN_PROGRESS` |
  `RESOLVED`), `attachments`) and `SupportTicketMessage` for replies.
- Endpoints: `POST /support/tickets`, `GET /support/tickets`, `POST /support/tickets/:id/messages`.
- Admin: list/filter, reply, change status; email the user on reply.
- Reports (§A9) can be escalated to a ticket.

## A19. Operations baseline

Not features, but required before real users:

- **Error tracking** (e.g. Sentry) for API and background jobs, with user id attached.
- **Database backups**: automated daily backups with point-in-time recovery; a tested restore.
- **Staging environment** mirroring production, with its own database and storage bucket.
- **Monitoring/alerts**: health endpoints already exist — wire them to uptime alerts; alert on
  queue failures and 5xx rate.
- **Secrets** in the hosting provider's secret store, never in the repo.
- **Rate limits** reviewed for auth, OTP and upload endpoints (`@nestjs/throttler` is
  already installed).
- **Seed data**: categories, launch area, subscription plans, admin account.

## A20. File upload security

Applies to **every** upload: handyman documents (today), and request photos (§A15),
portfolio (§A16), chat attachments (§A8), support attachments (§A18), shopper evidence
photos (§B7) later. Build it once as a shared `UploadService` that all features call; no
feature writes to storage directly.

### What already exists (keep it)

| Control | Where | Status |
| --- | --- | --- |
| Content validated by **file bytes (magic numbers)**, not the client's MIME type or extension | `common/utils/file-type.util.ts` (`sniffFileType`) | ✅ |
| **Whitelist**: PDF, JPEG, PNG, WebP only (no SVG, HTML, Office, archives, executables) | `ALLOWED_UPLOAD_MIME_TYPES` | ✅ |
| Files **renamed**: server-generated key `handyman-documents/{profileId}/{type}/{uuid}.{ext}`; extension taken from the sniffed type | `handyman.service.ts:242` | ✅ |
| Original filename kept only as sanitised display text | `sanitizeFileName` | ✅ |
| Path-traversal protection on keys | `storage/storage.util.ts` (`assertSafeStorageKey`), `local-storage.provider.ts:38` | ✅ |
| Size limit (5 MB default, `STORAGE_MAX_FILE_SIZE`) | `handyman.module.ts:23` | ✅ |
| Orphan cleanup if the database write fails | `handyman.service.ts:261` | ✅ |
| Malware scan of **source code** in CI | CI | ✅ (does not scan user uploads) |

### What to add

1. **Remove the URL-based document endpoint** (bug #16). Every file must come through the
   upload pipeline.
2. **Private storage, outside the web root** (bug #17).
   - S3/R2: bucket **not public**; no public domain attached; block public ACLs.
   - Local driver (development only): `STORAGE_LOCAL_ROOT` must be outside any directory
     served by the API, Nginx or Next.js `public/`. Never use the local driver in production.
   - Store the object **key** in the database (`fileKey`), not a URL. Migrate `fileUrl` →
     `fileKey`.
3. **Signed URLs with access checks.** `GET /files/:id/url` (or per-feature endpoints) checks
   the caller may see the file — owner, admin, or the other party on that job for job
   photos/chat attachments — and returns a signed URL valid ~5 minutes. Log every access to
   identity documents in `AuditLog`.
4. **No script execution / no inline rendering of risky types.**
   - Serve from a **separate domain** (e.g. `files.fetchit…`, the bucket's own domain), never
     the app or API domain, so a malicious file can't run in your site's origin.
   - Set response headers on objects: correct `Content-Type` (from the sniffed type),
     `X-Content-Type-Options: nosniff`, and `Content-Disposition: attachment` for PDFs (images
     may be `inline`). If files are ever proxied through the API, add
     `Content-Security-Policy: default-src 'none'; sandbox`.
   - Never serve user uploads from a directory where the server executes scripts.
5. **Re-encode images** (e.g. with `sharp`): decode and write a fresh JPEG/WebP. This removes
   anything hidden in the file (polyglot files, embedded payloads), **strips EXIF metadata
   (including GPS location from phone photos)**, normalises orientation, and caps
   dimensions (e.g. max 2560 px). Reject images that fail to decode.
   - Exception: shopper **evidence** photos (§B7) need capture time/location — record those
     in the database from the app's capture metadata *before* stripping, not from EXIF.
6. **PDF hardening.** PDFs can contain JavaScript and links. Only allow PDFs where needed
   (documents), always download (`attachment`), never render inline in the admin panel
   without a sandboxed viewer. Optionally convert to images for review.
7. **Malware scanning of uploads.** Scan every file (e.g. ClamAV in a sidecar, or the
   storage provider's scanning) before it becomes visible: upload → `PENDING_SCAN` →
   `CLEAN` | `REJECTED`. Infected files are deleted and the event audited.
8. **Per-feature rules** (config): allowed types and size per upload kind — e.g. documents
   PDF/JPEG/PNG ≤ 5 MB; request/portfolio/chat photos JPEG/PNG/WebP ≤ 5 MB; max files per
   request (5), portfolio (12).
9. **Validate size before buffering.** Keep Multer's `fileSize` limit on every upload route,
   plus a request body limit at the proxy (Nginx/Cloudflare), so oversized uploads are cut
   off before reaching memory.
10. **Rate limits and quotas.** Throttle upload endpoints per user (e.g. 20/hour) and cap total
    storage per user to stop abuse and runaway costs.
11. **Retention and deletion.** Delete files when their record is deleted, when a document is
    replaced/rejected (after the retention period), and on account deletion (§A17). Nightly job
    removes orphaned objects with no database row.
12. **Frontend.** Use the `accept` attribute for a better picker, but treat it as a
    convenience only — the backend is the authority. Show errors for wrong type/size clearly.

---

# Part B — Phase 2: Personal shoppers (non-payment features)

Money-moving steps are marked **[needs Part C]**.

## B1. Reference data and config

- `Location` (market): name, area, lat/lng, `geofence Json`, `zoneId`, `isActive`.
- `DeliveryZone`: name, polygon.
- `DeliveryFeeRate`: `(fromZoneId, toZoneId) → fee`. **The delivery fee is calculated by the
  server from market zone → customer zone and can never be edited by the customer or
  shopper.** Unknown route → `422`.
- `ShoppingCategory` (Foodstuff, Provisions, Meat & Fish, Toiletries, …).
- `PrepService` — "Cut potatoes", "Wash & cut vegetables", "Boil meat", "Blend pepper",
  "Debone fish" — admin-set fixed `fee` and `unit` (`PER_ITEM | PER_KG | FLAT`).
- Config: `serviceChargePercent` (+min/max), `vatPercent`, `priceBufferPercent`,
  `approvalTimeoutMinutes`, `autoApproveOrderHours`, `minShopperFee`, `maxShopperFee`.
  Orders store the config version they were priced with.

## B2. Shopper profile and verification

`ShopperProfile`: bio, `locationIds[]` (markets), `categoryIds[]`, availability,
`isOnline`, `rating`, `ratingCount`, `strikes`, `accountState`. Documents and admin
verification mirror the handyman flow (government ID/NIN, selfie, proof of address,
guarantor). Location-tracking consent captured at onboarding (NDPA 2023).

## B3. Shopping request (customer)

Each item **must** specify name, brand, size/weight, quantity, unit and the customer's
estimated unit price, plus a substitution preference.

```json
POST /shopping-requests
{
  "locationId": "uuid",
  "deliveryAddress": { "text": "...", "latitude": 6.45, "longitude": 3.47 },
  "items": [
    {
      "name": "Full Cream Milk Powder", "brand": "Peak", "size": "400g",
      "quantity": 2, "unit": "tin", "estimatedUnitPrice": 4500,
      "notes": "optional",
      "substitutionPreference": "REFUND",       // REFUND | SIMILAR_UP_TO
      "maxSubstitutePrice": null                // required for SIMILAR_UP_TO
    }
  ],
  "prepServices": [{ "prepServiceId": "uuid", "itemIndex": 3, "quantity": 1 }],
  "note": "optional"
}
```

Response includes a server-calculated estimate: goods + prep + delivery + service charge +
VAT, with shopper fee "set by bids". Customers can save a list as a template and reorder.

## B4. Matching and bidding (inDrive-style)

- Visible only to shoppers who are approved, online, cover the `locationId` and at least
  one item category. New requests pushed in real time.
- Shopper bids **only their fee**:
  `POST /shopper/requests/:id/offers { shopperFee, etaMinutes, note? }`, bounded by
  `minShopperFee`–`maxShopperFee`. No delivery fee, prep fee or item prices in the bid.
- One active offer per shopper per request; withdraw while open.
- Customer sees offers with the shopper's rating, completed count, completion rate and a
  **server-calculated full breakdown per offer**.
- Favourite shopper: customer can send a request to a favourite first (first refusal for
  N minutes).

## B5. Pricing (server-calculated, never posted by the client)

```
goodsSubtotal     = Σ approved item price × quantity
prepServicesTotal = Σ prep fees
shopperFee        = winning bid
deliveryFee       = DeliveryFeeRate(marketZone → customerZone)
serviceCharge     = clamp(goodsSubtotal × serviceChargePercent)
vat               = vatPercent × configured taxable lines
customerTotal     = sum of the above
priceBuffer       = goodsSubtotal × priceBufferPercent  (refundable)
```

Accepting an offer and paying is **[needs Part C]**.

## B6. Order lifecycle and exceptions

States: `PAID → EN_ROUTE → SHOPPING → PURCHASED → DELIVERING → DELIVERED → APPROVED |
AUTO_APPROVED → SETTLED`, plus `CANCELLED`, `DISPUTED`.

Rule: **no change to what the customer owes without customer approval**; the shopper
never pays out of pocket.

| Situation | Behaviour |
| --- | --- |
| Item costs more | Shopper submits new price + geotagged photo → customer `APPROVE` / `REJECT_SKIP` / `REJECT_SUBSTITUTE`. Optional customer setting `autoApproveIncreaseUpTo` (₦/item). No reply within `approvalTimeoutMinutes` → item skipped. Increase paid from buffer **[needs Part C]**. |
| Item not found | Mark `UNAVAILABLE` with geotagged photo + reason. If preference `SIMILAR_UP_TO`, substitute within limit is auto-approved; otherwise customer approves/rejects. No reply → skipped. |
| Item cheaper | Actual price + receipt photo recorded; difference refunded **[needs Part C]**. |
| Delivered | Customer approves, or flags specific items (photo) → `DISPUTED`; rest proceeds. Auto-approve after `autoApproveOrderHours`. |

Timeouts run as BullMQ delayed jobs. Item-state, price-change and substitution endpoints
follow `docs/personal-shopper-backend.md` §4.4, with the changes in §B9.

## B7. Proof of shopping (no continuous tracking)

Location is collected **only during an active order** (start shopping → handover).

| Control | Requirement |
| --- | --- |
| Market check-in | `POST /shopper/orders/:id/start-shopping { lat, lng }` → `422` unless inside `Location.geofence`. |
| Location during order | `POST /shopper/orders/:id/location` (throttled ~60 s); customer sees it only in `SHOPPING`/`DELIVERING`; deleted after retention period (e.g. 90 days). |
| In-app camera only | Evidence uploads carry `capturedAt`, `lat`, `lng`; reject captures older than ~5 min or outside the geofence. |
| Not-found monitoring | Nightly job compares each shopper's not-found rate per market with peers; outliers flagged for admin. |
| Customer flag | `POST /orders/:id/items/:itemId/flag { reason }` → admin queue. |
| Sanctions | Strikes → warning → lower matching priority → suspension. |

## B8. Chat, anti-leakage, ratings, stats

- Chat per order (reuse §A8 infrastructure). **Phone numbers hidden.** Message filter
  detects phone numbers, 10-digit account numbers, "WhatsApp", "call me on" → block/mask,
  warn, log; repeats → strike.
- Exact address revealed only after payment, hidden after settlement.
- Reports of off-app solicitation (§A9 `reports`); configurable reward on confirmation.
- Reviews reuse §A4 with `shoppingOrderId`.
- **Shopper stats:** `totalEarned`, `pendingEarnings`, `todayEarnings`, `completedOrders`,
  `cancelledOrders` (+ `cancelledByShopper`), `completionRate`, `notFoundRate`, `rating`,
  `ratingCount`. Earnings fields **[needs Part C]**.
- **Customer stats:** `totalSpent`, `ordersCompleted`, `ordersCancelled`, `totalSaved`.

## B9. Conflicts with `docs/personal-shopper-backend.md`

| Topic | Old doc | Correct behaviour |
| --- | --- | --- |
| Offer body | `items[].proposedPrice`, `services[].fee`, `deliveryFee` | `shopperFee` only (§B4) |
| Delivery fee | Shopper may set it "where permitted" | Never editable (§B1) |
| Dashboard stats | `todayEarnings`, `pendingEarnings`, `activeOrders`, `completedOrders`, `rating` | Add `totalEarned`, `cancelledOrders`, `completionRate`, `notFoundRate` (§B8) |
| Refunds | Not specified | Customer in-app wallet only (Part C) |
| Buffer, timeouts, auto-approve | Not specified | §B5, §B6 |

---

# Part C — Payments (deferred, to be discussed)

Not to be built until agreed. Recorded here so Part A/B designs leave room for it.

Agreed so far:

- Handymen are paid **directly by customers**; the app never holds handyman job money.
- Handyman subscriptions will move from manual admin activation (§A7) to automated billing.
- Customers will have an **in-app wallet**; all customer refunds go to the wallet, **never
  to a bank**; wallet balance can be used for future orders. Shoppers withdraw earnings to
  their bank.
- Shopping orders are paid into **escrow** at offer acceptance; the shopper is paid after the
  customer approves the goods (or auto-approval).

To discuss:

1. Provider: Paystack or Flutterwave (card, dedicated virtual accounts, transfers,
   subscriptions, webhooks).
2. Licensing: holding customer funds may require a CBN licence — funds held by the licensed
   provider, Fetchit keeps the ledger. Get a fintech-lawyer opinion.
3. Ledger design (double-entry, available vs. held balances).
4. When **nothing** on a shopping list is found: full refund, or a call-out fee to the shopper?
5. Fee values: service charge, VAT base, price buffer, shopper fee bounds, subscription prices.
6. Account-closure / chargeback exception path for wallet balances.

---

## Open decisions (business)

1. Subscription prices, trial length, and when `subscriptionEnforced` is switched on.
2. Default `serviceRadiusKm` and min/max.
3. `autoConfirmCompletionHours`, `guaranteeDays`, strike thresholds.
4. Reveal handyman/customer phone numbers after acceptance, or mask them?
5. Launch area (one zone first is recommended) — needed for §A14.
6. SMS provider for OTP and alerts (Termii, Africa's Talking, …) and monthly SMS budget.
7. Maps/geocoding provider (Google Places or alternative).
8. `requestExpiryDays`, max photos per request, max portfolio items.
9. Terms of Service and Privacy Policy text (needed for §A17 consent).
10. Part C items above.
