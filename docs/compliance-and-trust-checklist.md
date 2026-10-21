# Fetchit — Legal, Compliance & Trust Checklist

Status: draft · Written 2026-10-14 · Covers `fetchit_fe`, `fetchit_be` and business tasks

This is a checklist, not legal advice. Items marked ⚖️ need a Nigerian lawyer's review
before launch. Backend items here are specified in more detail in
`docs/backend-feature-requirements.md`.

Applicable law to keep in mind: **Nigeria Data Protection Act 2023 (NDPA)** and the
NDPC's General Application and Implementation Directive (GAID) 2025;
**Federal Competition and Consumer Protection Act 2018 (FCCPA)**; Cybercrimes Act 2015;
CAMA 2020 (business disclosure). If you later serve users outside Nigeria, GDPR/UK GDPR
may also apply.

---

## 1. What the code shows today (findings)

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| 1 | **High** | `src/app/components/auth/register.tsx:238-244`, `login.tsx:159-165` | "Terms of Service" and "Privacy Policy" links are `href="#"` — **no policy pages exist**. Users are told they "agree" to documents that don't exist. | Write the policies (§2) and link to real pages. |
| 2 | **High** | Same files | Consent is "by clicking Signup you agree" (browsewrap), and consent is not recorded. | Unticked checkbox at sign-up, recorded with version + timestamp (§3). Remove the "by signing in you agree" line from login. |
| 3 | **High** | `src/app/components/landing_page/testimonial_data.ts` | Named testimonials (e.g. "Sarah Okeke, Boutique Owner (User)": "I honestly can't function without it anymore") for a product that has not launched. Presented as real reviews, they are **fake reviews** (FCCPA misleading representation). | Remove until you have real, consented testimonials; or label clearly as illustrative. |
| 4 | **High** | `src/app/components/landing_page/faq.tsx:39` | Claims "thorough background checks" and "**insurance coverage**". Verification today is ID/selfie/address documents only; there is no insurance. | Say exactly what is checked ("ID and address verified by our team"); remove insurance unless a policy exists. |
| 5 | Medium | `src/app/components/landing_page/how_it_works.tsx:30` | "A **trained**, verified Fetchit partner picks up your request **instantly**." No training programme exists; pickup is not instant (bids/applications). | "A verified Fetchit partner responds to your request." |
| 6 | Medium | Landing copy (`about.tsx`, `faq.tsx`) | Brand misspelt as "**Fetchi**" in several places; mix of "Fetchit"/"FetchIt" (emails use "FetchIt"). | One spelling everywhere. |
| 7 | Medium | `src/app/components/landing_page/footer.tsx` | Footer has generic `twitter.com`, `whatsapp.com`, `instagram.com` links, no policy links, no company details. | Real social handles; policy links; business details (§6). |
| 8 | **High** | `src/lib/api-client.ts:34,68` | Access **and refresh tokens are in `localStorage`**, and the access token is also in a JS-readable cookie. Any XSS steals the session. | Move to `HttpOnly; Secure; SameSite` cookies set by the backend; refresh token never readable by JS. |
| 9 | Medium | `src/app/onboarding/personal-details/page.tsx:91`, `src/app/(dashboard)/shopper/onboarding/page.tsx:82` | Onboarding drafts (personal details **and photo preview**) saved to `localStorage` indefinitely. On a shared phone/computer, the next person can read them. | Keep only non-sensitive fields, never images/ID data; clear on submit and on logout; expire after e.g. 24 h. |
| 10 | Low | `src/app/(dashboard)/layout.tsx:26` | Vercel Analytics is loaded. It is cookieless, but it is still a third-party processor. | Disclose in Privacy Policy and the SDK register (§5). |
| 11 | Medium | `src/app/components/dashboard/handymen/nav-icons.tsx:6,8`, `src/app/components/shared/logo.tsx:16` | `<img>` without `alt`. | Add `alt` (logo: "Fetchit"; decorative icons: `alt=""` + `aria-hidden`). |
| 12 | Medium | `src/app/onboarding/personal-details/page.tsx:337,369` | Clickable `<div>`s for photo/certificate upload — not reachable by keyboard or screen reader. | Use `<button type="button">` or a `<label>` for the file input. |
| 13 | Medium | 17 places with `outline-none` and no `focus-visible` style | Keyboard users can't see where focus is. | Add a visible `focus-visible:ring` to every interactive element. |
| 14 | Low | `src/app/components/dashboard/handymen/settings/settings-shell.tsx:114` | "Privacy settings" tab is a placeholder. | Build it (§7): consents, data export, delete account. |
| 15 | Low | `fetchit_be/src/emails/templates/*` | Emails have "© FetchIt" only — no company address or support contact. (They are transactional, so no unsubscribe needed **yet**.) | Add business details and support link to all emails; unsubscribe for any non-transactional email (§8). |

Not found in the reviewed code (good): no ad/tracking pixels, no third-party chat widgets,
fonts are self-hosted (no Google Fonts requests).

---

## 2. Policies to write ⚖️

Publish each as a page (`/legal/terms`, `/legal/privacy`, …), linked from the footer, sign-up,
app settings and emails. Each has a **version** and **effective date**; keep old versions.

### 2.1 Terms of Service
- Who Fetchit is (legal name, RC number, address) and that it is a **marketplace** connecting
  customers with independent handymen and personal shoppers — not their employer.
- Handymen are paid **directly by customers**; Fetchit is not party to that payment and does
  not guarantee workmanship (state what Fetchit *does* do: verification, ratings, reports).
- Eligibility: **18+**; one account per person; accurate information.
- User conduct, prohibited use, prohibited items (§9.4), no off-platform solicitation (shoppers).
- Reviews: must be genuine, from completed jobs; Fetchit may remove reviews that break rules.
- Subscriptions (handymen): price, billing period, auto-renewal, how to cancel, what
  happens on non-payment.
- Account suspension/termination and appeal route.
- Liability limits and disclaimers (as far as FCCPA allows — consumer rights can't be waived).
- Dispute resolution, governing law (Nigeria), contact.
- Separate **Provider Terms** (handymen, shoppers): verification, conduct, subscription,
  strikes, data they receive about customers and how they may use it.

### 2.2 Privacy Policy (NDPA)
- Controller identity and contact; **Data Protection Officer** contact.
- What data, why, and the **lawful basis** for each: account (contract), phone OTP (contract/
  security), ID documents & selfie (verification — legitimate interest/consent), **location**
  (matching; shopper tracking only during orders), chat (service + safety), reviews,
  analytics (Vercel), emails/SMS.
- Who receives it — list processors (§5) and where they are (most are **outside Nigeria** →
  cross-border transfer basis needed).
- Retention periods per data type (§7.3).
- User rights: access, correction, deletion, portability, objection, withdraw consent,
  complain to the NDPC — and how to exercise them in-app.
- Security measures (high level) and breach notification.
- Children: service not for under-18s.

### 2.3 Refund & Cancellation Policy ⚖️
- **Handyman jobs:** payment is between customer and handyman; Fetchit doesn't refund job
  payments. Explain how to report a problem and what Fetchit can do (mediation, suspension).
- **Handyman subscriptions:** cancellation stops renewal; whether partial periods are
  refunded; what happens on failed payment.
- **Shopping orders (phase 2):** item not found, price changes, substitutions, cheaper
  items, damaged/wrong items, cancellations at each stage, the price buffer, and
  **refunds to the in-app wallet**.
  ⚖️ *Wallet-only refunds must be disclosed before payment and checked against FCCPA —
  a regulator or court may require a refund to the original payment method in some cases
  (e.g. failed service). Have a lawyer confirm, and keep the manual refund-to-source path
  from the backend doc for those cases.*

### 2.4 Cookie Policy
- List every cookie/storage item, purpose, duration and whether it is essential.
  Today: auth cookie (`accessToken`, essential), `localStorage` drafts (functional),
  Vercel Analytics (cookieless analytics).
- How to change preferences.

### 2.5 Other documents
- **Community Guidelines / Code of Conduct** (customers and providers; safety, respect, no
  harassment, no discrimination).
- **Review Policy** (who can review, moderation rules, no paid/incentivised reviews).
- **Prohibited Items List** (shopping).
- **Acceptable Use** for chat (no sharing contacts to bypass the platform for shoppers,
  no abuse).

---

## 3. Consent

| Consent | How | Stored |
| --- | --- | --- |
| Terms + Privacy at sign-up | **Unticked** checkbox, sign-up disabled until ticked, links open the documents | `UserConsent` (doc, version, timestamp, IP) — backend §A17 |
| Re-consent when Terms/Privacy change materially | Blocking modal on next login | Same |
| Marketing emails/SMS | **Separate**, unticked, optional checkbox; never bundled with Terms | `marketingOptIn` + timestamp |
| Location (shoppers, during orders) | Explained at onboarding + OS permission at first use | `UserConsent` (`LOCATION_TRACKING`) |
| ID documents / selfie processing | Explained on the upload screen (why, who sees it, how long kept) | `UserConsent` (`ID_VERIFICATION`) |
| Non-essential cookies (if/when added) | Cookie banner (§4) | Banner choice (cookie + server if logged in) |

Rules: no pre-ticked boxes; withdrawing consent must be as easy as giving it (settings toggle).

---

## 4. Cookie consent banner

Current state: only essential cookies + cookieless analytics → a banner is **not strictly
required today**, but a cookie policy is. Add the banner **before** adding any
non-essential cookie or tracker (Google Analytics, Meta Pixel, Hotjar, ad tags, etc.).

Banner requirements:
- Shown on first visit; **"Accept all" and "Reject all" equally prominent** (same size,
  colour weight, same screen); "Customise" for categories.
- Nothing non-essential loads until the user accepts.
- Choice remembered (e.g. 6–12 months); "Cookie settings" link in footer to change it.
- Accessible: keyboard focus moves into it, readable by screen readers, doesn't block
  reading the policy.

---

## 5. Data minimisation and third-party SDK audit

### 5.1 Don't collect what you don't need
- Sign-up: name/username, email, phone, password. Nothing else.
- Customers: address only when posting a job; no ID documents.
- Providers: ID, selfie, address proof — needed for verification; **delete rejected/
  superseded documents** after the retention period.
- Don't collect date of birth, gender, NIN number itself, or BVN unless a feature truly
  needs it (store verification result, not the raw number, where possible).
- Shopper location: only during active orders (backend §B7). No background tracking.
- Customer email/phone: never shown to providers in feeds; phone only after acceptance
  (backend §0.1 #2, #7).
- Logs: don't log passwords, OTPs, tokens, full documents, or full phone numbers.

### 5.2 Third-party register (keep it current)

| Service | Used for | Data sent | Location | DPA signed? |
| --- | --- | --- | --- | --- |
| Vercel (hosting + Analytics) | Frontend hosting, page analytics | IP, page views, device | USA/global | ☐ |
| Backend host (TBC) | API, database | All app data | ☐ | ☐ |
| Cloudflare R2 / Cloudinary | Document & photo storage | ID documents, selfies, photos | USA/global | ☐ |
| Resend | Transactional email | Email, name | USA | ☐ |
| Google (OAuth sign-in) | Login | Email, name, Google ID | USA | ☐ |
| SMS provider (TBC) | OTP, alerts | Phone, message | ☐ | ☐ |
| Maps/geocoding (TBC) | Address search | Typed address, coordinates | ☐ | ☐ |
| Error tracking (TBC) | Crash reports | Stack traces, user id | ☐ | ☐ |
| Payment provider (Part C) | Payments | Payment data | ☐ | ☐ |

For each: purpose, minimum data, data processing agreement, cross-border transfer basis,
disclosed in the Privacy Policy. Review before adding any new SDK.

---

## 6. Business details (CAMA / FCCPA / trust)

Show on the website footer, a Contact/About page, emails, invoices/receipts and app stores:
- Registered company name and **CAC RC number**
- Registered office address
- Support email, phone/WhatsApp, support hours
- Data Protection Officer contact
- Links to all policies

Register with the **NDPC** if Fetchit qualifies as a Data Controller/Processor of Major
Importance (likely once you pass the user thresholds — ⚖️ confirm), appoint a DPO, and
file the annual compliance audit when required.

---

## 7. User data rights in the app

### 7.1 Privacy settings page (replaces the placeholder tab)
- View/withdraw consents (marketing, location).
- **Download my data** (backend `GET /users/me/export`).
- **Delete my account** (backend `DELETE /users/me`): clear explanation of what is deleted
  vs. kept (e.g. anonymised reviews, records kept for legal reasons), confirm step, no
  guilt-trip copy.
- Link to Privacy Policy and DPO contact.

### 7.2 Deletion request without an account
A public form/email (`privacy@…`) for people who can't log in, with identity check.
Respond within the NDPA deadline (track requests in the support/ticket system).

### 7.3 Retention schedule (proposal — confirm with lawyer)

| Data | Keep |
| --- | --- |
| Account data | Life of account; anonymise on deletion |
| Rejected/old ID documents | Delete after 90 days |
| Approved ID documents | Life of provider account + short period after |
| Shopper live location | 90 days after order |
| Chat messages | 12 months after job, longer if under dispute |
| Audit logs | As required for security/legal (e.g. 2 years) |
| OTP codes, password reset tokens | Until expiry |

### 7.4 Breach response
Written plan: who decides, how to contain, **notify the NDPC within 72 hours** where
required, notify affected users, log the incident.

---

## 8. Emails and SMS

- **Transactional** (verification, password reset, job updates): no unsubscribe needed,
  but include business details and support contact.
- **Marketing/newsletters/promos**: only with opt-in; **one-click unsubscribe link** in
  every message; honour within days; `List-Unsubscribe` header.
- SMS marketing: opt-in, "Reply STOP" or equivalent, respect DND rules.
- Welcome email is borderline — keep it purely informational, or treat it as marketing.

---

## 9. Honest product rules (dark patterns, fees, reviews, claims)

### 9.1 No dark patterns
- Equal-weight accept/decline buttons; no pre-ticked boxes.
- Cancelling a subscription in as few steps as starting one, in-app.
- No fake urgency ("3 people are looking at this"), no fake scarcity, no countdowns that
  reset.
- No confirm-shaming ("No thanks, I like overpaying").
- Account deletion reachable from settings, not hidden behind support.
- No hidden auto-renewal: show renewal date and price; remind before renewal (backend §A7).

### 9.2 No hidden fees
- Every fee shown **before** the user commits: shopper fee, delivery fee, service charge,
  VAT, price buffer — itemised, with total.
- Delivery fee shown as soon as an address is chosen.
- Subscription prices shown VAT-inclusive (or clearly "+ VAT").
- No fee added after payment except customer-approved price changes (backend §B6).

### 9.3 Genuine reviews only
- Reviews only from completed jobs (backend §A4); one per job.
- Never write, buy or incentivise reviews; never hide negative reviews except for policy
  breaches (abuse, personal data) — log moderation reasons.
- Testimonials on the website: real users, written consent, real names only with permission.

### 9.4 Prohibited items (shopping) and services
Define and enforce: illegal drugs, weapons, prescription-only medicines without a
prescription, alcohol/tobacco to under-18s, counterfeit goods, hazardous materials, etc.
Handymen: no gas/electrical work beyond what the provider is certified for (collect
certificates for regulated trades).

### 9.5 Claims
Only claim what is true and provable today. Replace: "insurance coverage", "thorough
background checks", "trained", "instantly", unverified stats. Keep evidence for any number
you publish (users, rating, response time).

---

## 10. Accessibility (WCAG 2.1 AA target)

- **Alt text** on every meaningful image; `alt=""` for decorative ones.
- **Keyboard**: every action reachable with Tab/Enter/Space; logical focus order; visible
  focus ring; no keyboard traps in dialogs/drawers (Radix handles most — check custom
  components); skip-to-content link.
- Form fields have visible labels, errors announced (`aria-describedby`), not colour-only.
- Colour contrast ≥ 4.5:1 for text (check brand purple on white and muted greys).
- Text resizes to 200% without breaking; works at 320 px width.
- Respect `prefers-reduced-motion` for GSAP/scroll animations (landing page uses them).
- OTP input accessible (paste supported, labelled).
- Run axe/Lighthouse in CI (Playwright is already set up — add `@axe-core/playwright`).

---

## 11. Licences

| Asset | Licence | Action |
| --- | --- | --- |
| Inter, DM Sans, Ubuntu Sans (self-hosted) | SIL Open Font License 1.1 | Commercial use OK; keep a copy of the licence in `src/app/fonts/` |
| Ubuntu (classic) | Ubuntu Font Licence 1.0 | Commercial use OK; keep the licence file |
| `public/` images (backgrounds, `Profile*.svg`, `faq*.png`, `Testimonial_bg.png`, etc.) | **Unknown** | Record the source and licence of each; replace anything without one. People's faces need a model release. |
| Lucide icons | ISC | OK |
| npm dependencies | Mostly MIT/Apache | Generate a licence report (`pnpm licenses list`) and keep it |
| Logo/brand name | — | Check trademark availability for "Fetchit" in Nigeria and register it |

---

## 12. Other things important for Fetchit specifically

1. **Safety for in-home services.** Customers let strangers into their homes; handymen enter
   unknown homes. Add: verified-badge explanation, show provider photo + name before
   arrival, "share job details with a trusted contact", in-app **report/emergency** button
   with a published safety contact, and guidance in Community Guidelines.
2. **Marketplace status and liability.** Terms must make clear providers are independent
   (not employees), what Fetchit is and isn't responsible for, and avoid wording
   ("our handymen", "Fetchit partner will fix") that implies employment or guarantees. ⚖️
3. **Food handling (prep services: cut, boil, debone).** Hygiene expectations for shoppers,
   allergy notes field, liability wording, and whether certain prep is allowed at all. ⚖️
4. **Age 18+** for all accounts (enforce at sign-up; also stated in Terms).
5. **Wallet and money (Part C).** CBN licensing question, wallet-only refunds disclosure,
   VAT registration with FIRS before charging VAT. ⚖️
6. **Session security.** Tokens to HttpOnly cookies (finding #8); one session per device
   (backend §0.1 #12).
7. **Data residency.** Most processors are outside Nigeria — document the transfer basis
   under the NDPA. ⚖️
8. **Content moderation.** Chat and reviews can contain abuse or personal data — reporting,
   moderation queue, and retention rules.
9. **Accessibility of OTP/SMS.** Offer voice-call OTP or email fallback for users who can't
   receive SMS.
10. **App store requirements** (when you ship mobile apps): privacy labels/data safety form,
    in-app account deletion, and a public privacy policy URL — all required by Apple/Google.

---

## 13. Launch checklist

- [ ] Terms, Provider Terms, Privacy, Refund & Cancellation, Cookie policies written, reviewed ⚖️, published
- [ ] Real links in sign-up, login, footer, emails, settings
- [ ] Sign-up consent checkbox + stored consent; separate marketing opt-in
- [ ] Fake testimonials removed; unsupported claims fixed (insurance, background checks, trained, instantly)
- [ ] Brand spelling consistent
- [ ] Business details (RC number, address, support, DPO) on site and emails
- [ ] Tokens moved to HttpOnly cookies; onboarding drafts no longer store sensitive data
- [ ] Upload security done (backend §A20): ID documents in private storage with signed URLs, URL-based document endpoint removed, images re-encoded with EXIF/GPS stripped, uploads scanned
- [ ] Third-party register complete with DPAs
- [ ] Privacy settings page: consents, export, delete account; deletion request form
- [ ] Retention schedule and breach plan written
- [ ] Alt text, keyboard access, focus styles fixed; axe check passing
- [ ] Font licence files added; image sources/licences recorded
- [ ] Prohibited items/services list and Community Guidelines published
- [ ] Safety features: report button, safety contact, trusted-contact sharing
- [ ] NDPC registration requirement confirmed ⚖️; DPO appointed
