---
title: SMART Disburse — UK flow
type: guide
status: draft
last_reviewed: 2026-12-10
product: smart-disburse
version: "R3"
source: built in the prototype on feature/sd-uk (TCDM-5306, 2026-12-10); Figma ⌛️ SD (Versioning) 3xOqsx6FVPNEAiSSpPCLJN, pages 🇬🇧 UK FPS 17977:979 and V2.0 - Canada (VC) 16003:15092
---

# SMART Disburse — UK flow

The single-payee flow for the United Kingdom. It is the [US Default flow](us-default.md) with UK data and formats:
same screens, layout, components and behaviour. Multi-Party has no UK version.

**Entry:** the "SMART Disburse - UK" card on `src/pages/smart-disburse/index.html` →
`src/pages/onboarding/index.html?flow=uk`. The UK flow uses the same pages as US; `?flow=uk` is stored for the tab
(`OBFlow.isUK()`), and switching between US and UK starts a fresh demo.

## Flow map

```mermaid
flowchart TD
  W[Welcome<br/>index.html] --> V[Verification Step<br/>confirm-identity.html] --> I[Confirm Identity<br/>confirm-business-details.html]
  I --> D[Review Documents<br/>review-documents.html] --> P[Receive Payment<br/>paywall.html]
  P --> VC[Instant with a Virtual Card<br/>instant-virtual-card.html]
  P --> BK[Bank Account Details<br/>bank-details.html]
  VC --> VCS[One Final Step<br/>virtual-card-summary.html] -->|Get Card Now + sign| CC[Card Created!<br/>card-created.html]
  BK -->|Next: Confirmation of Payee| COP{CoP}
  COP -->|match| BKI[Account Information<br/>bank-account-info.html] --> BKS[One Final Step<br/>bank-summary.html]
  COP -->|close / no match, unable| BK
  COP -->|limit reached| P
  BKS -->|Deposit + sign| BKD[Successfully Submitted<br/>bank-submitted.html]
```

## Differences from US

| Area | UK |
|---|---|
| Currency, data | £1,000.00 from Horizon Inc.; payee Charles Calderon, Altrincham WA14 2DT (`src/data/sd-uk*.json`) |
| Chrome | Menu and footer as US, UK flag, no E-Sign Consent link, FCA line under "Powered by" |
| Identity questions | Claim number + postcode |
| Payment methods | Instant Virtual Card, then Send to my Bank Account (both "Funds expected instantly"). No debit card, no check |
| Formats | Dates `DD - MM - YYYY`; phone UK flag + `0000 000000` (shown `+44 7912 345656`); Postcode `SW1A 1AA`; NIN `AA000000A`; CRN `AA000000`; Country locked to the UK |
| Bank | Sort Code + 8-digit Account Number, Account Type (Personal / Business), Confirmation of Payee. No Account Ownership (removed, Andrian 2026-12-10) |
| Consents | Terms of Use + Privacy Policy (UK texts). The Virtual Card summary has two checkboxes instead (product owner's terms, Andrian 2026-12-10): Virtual Card Terms & Conditions; Terms of Use and Privacy Policy. No E-Sign |
| Signature | "Sign to authorize payment" as in the US, but "Your Full Name" starts empty (Virtual Card and bank summaries; Andrian 2026-12-10) |
| Receipts | UK receipt date "Wed, 20 May 2026 18:05:01 (BST)" |

## Screens added for UK

- **Instant with a Virtual Card** (`instant-virtual-card.html`): the US page with the Canada layout (titled groups).
  - Individual: Personal Information (Legal First Name, Legal Last Name, Date of Birth, NIN), Residential Address,
    Contact Information.
  - Business: Business Information (Legal Business Name, Date of Incorporation, CRN), Primary Business Address,
    Contact Information.
  - Contact Information starts with the info box "Your phone number and email address will be linked to your Virtual
    Card." and **Why is this needed?**, which opens **Your security matters** (bottom sheet on phone).
  - "How you can use your Virtual Card" opens the sample card dialog with the US title ("Here's a Sample" / "Virtual Card") and the US
    sample card (Figma 19555:31189) with "£", no "debit", "EXP." instead of "VALID THRU", "CARDHOLDER NAME" and no Mastercard logo (so no
    Trademark Disclaimer), no Digital Wallet row; same dialog from "How to use this card" on Card Created!.
- **One Final Step** (`virtual-card-summary.html`, Figma 16574:30143): titled groups, each with its own Edit, as on the
  form (Individual: Legal First Name, Legal Last Name, Date of Birth, NIN in full; Billing Address … United Kingdom;
  Phone Number, Email. Business: Legal Business Name, Date of Incorporation, CRN; same address and contact). Two
  checkboxes (product owner's terms; Figma 17146:13908 "All Review" was dropped): "By ordering this you agree to Virtual
  Card Terms & Conditions." and "I've read, understand and consent to the Terms of Use and Privacy Policy." (standard checkboxes on the left, no box; the links
  open the documents without ticking). Get Card Now is enabled when both are ticked, then the US signature dialog with
  "Your Full Name" empty.
- **Card Created!** (`card-created.html`, Canada layout, Figma 17154:30109 / 17154:49798): "How to use this card", £
  card with "EXP." and no "debit" (holder = the business for a business payee), Download Card Details, Trademark
  Disclaimer, then a "Receipt Details" card (Download link; Legal Full Name or Legal Business Name, Receipt Date (UK),
  Transaction ID, Client Payment Reference ID, client name) and Finish and Close. Both download buttons open the US
  "Get your receipt" dialog.
- **Bank Account Details** (`bank-details.html`): the US form with UK fields; Next runs Confirmation of
  Payee (the SX UK build, `sx-uk-bank.js`): Update Required (close match / no match), Unable to Verify, Verification
  Temporarily Unavailable, Additional Information Needed (account reference), Verification Limit Reached (→ Receive
  Payment or Contact Us). Three attempts.

## Demo parameters

| Parameter | Where | Effect |
|---|---|---|
| `?flow=uk` | any SD onboarding page (usually `index.html`) | starts the UK demo |
| `?payee=business` / `?payee=individual` | any UK page, e.g. `index.html?flow=uk&payee=business` | which Virtual Card Account Information form is shown; kept for the session (default individual) |
| `?3ds=0` / `?3ds=1` | any UK page, e.g. `index.html?flow=uk&3ds=0` | Virtual Card Account Information: `0` = 3DS not required, Contact Information without the info box and "Why is this needed?" (Phone and Email stay); `1` / no param = required (default). Kept for the session; Individual and Business; summary and receipt unchanged |
| `?cop=<scenario>` | `bank-details.html` | CoP outcome (only while the URL has it; without `?cop=` the page resets to `match`; no demo bar in SD): `match`, `reference`, `reference-nomatch`, `close-name`, `close-name-type`, `no-name`, `no-name-type`, `unable`, `unavailable`, `limit`, `limit-none` |

The UK Virtual Card Account Information page also has a **scenario widget** (prototype only, the SMART Enroll pattern):
a pill bottom-right ("Individual · 3DS") opens "Account Information scenario" with Payee [Individual | Business] and 3DS
[Required | Not required]. It sets the same values as `?payee=` and `?3ds=`, keeps what was typed in the fields both forms
share, and reloads. Not on the summary, receipt or US pages.

Receive Payment (`paywall.html`) has the same widget, "Receive Payment scenario", with Payment methods
[Both | Bank disabled | VC disabled]; the same values as `?methods=both|vc|bank` (vc = only the Virtual Card enabled,
bank = only the bank), kept for the session (`ukPayMethods` in the SD state). A disabled method looks like Figma
21081:69196: the row at 60% opacity, gray icon, no chevron, `aria-disabled`, not clickable or focusable.
Both widgets come from one helper, `SDUkScenario.mount()` in `src/scripts/sd-uk-scenario.js`.
`?payee=`, `?3ds=` and `?methods=` also work as the first URL of a fresh session (the page reads the URL before the
context is built) and are then kept for the session. On phone/tablet the page gets 128px of bottom space, so the pill never covers
the footer or the FCA line at the page end.

## Open questions

- TODO(confirm): Virtual Card Terms & Conditions text (placeholder), UK Trademark Disclaimer wording (US text is used).
- TODO(confirm): Client Payment Reference ID = the payable's bill number (demo `CPR-2026-000123` when there is none);
  Download Card Details and the receipt's Download do the same thing (the US receipt PDF); the How dialog title size.
- TODO(confirm): CoP runs on the bank details step (as in SX UK); the UK Figma draws its dialogs over the bank summary.
