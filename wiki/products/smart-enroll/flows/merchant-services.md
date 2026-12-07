---
title: SMART Enroll — Merchant Services add-on
type: flow
status: draft
last_reviewed: 2026-12-07
product: smart-enroll
area: merchant-services
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28003-46286
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO page 28003:46286 (incl. BlueSnap section 30397:63675) and comments on 2026-11-17; decisions D-2, D-3, D-4 (defaults accepted 2026-11-18); needs human review
---

# Merchant Services add-on

Added from the left panel (⊕). Adds the **Financial** and **Business Plan** tabs. Removing it discards both.
Index: [standard.md](../standard.md).

## Payment processor (D-3)
**2026-12-07 Andrian: recommended provider shown as Prysym USA** (Figma 28597:82011 / 86859; overrides the earlier
"BlueSnap replaces Prysym USA"). Internal id stays `bluesnap` (stored data). Still "BlueSnap" only where the Figma frames
draw it: the attestation terms rows "… for BlueSnap." and their BlueSnap document links (30243 / 30251); the Learn more
link still goes to the BlueSnap site, TODO(confirm). Earlier text: **BlueSnap is the preferred processor** in R1 and replaced Prysym USA
([old 28582:56003](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28582-56003) is outdated for the default).
"Use your own payments processor" stays.

- Default: "Current option: BlueSnap" in Financial. BlueSnap section:
  [30397:63675](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-63675)
  (Business Information [30397:61468](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-61468),
  Financial [30397:62328](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-62328)).
- **Change processor** → "Select a payments processor — Onboard with our preferred provider, BlueSnap (Recommended)… Or use
  your own payments processor": search of EMV processors → processor-specific fields (MCC Code, Maximum Monthly Amount,
  Account Number, Processor Description, Settlement Platform, Merchant Number, Sort Code, Duplicate Checking + seconds +
  override, Default Industry Classification retail / ecommerce / moto), Merchant Service Details (contact), Payment Details
  (use existing bank account vs set up a new settlement account; Capture more than was Pre-Authorized), VAR Sheet.
- Switching processor → "Information will be discarded — Changing payment processor will discard all information from Merchant Service tab!"

## Financial tab
Figma: [section 28582:53698](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28582-53698) ·
errors [28665:78897](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-78897),
[28665:80967](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-80967),
[28665:82835](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-82835)

1. **Business and Financial Information** — Parent Company, Date of Incorporation, product line description, Industry,
   Business Sales Volume / Turnover (USD), Number of Employees, revenue / funding sources, MCC Code, Currency, current
   processor. **Operating Status and Merchant Tax ID # removed** (Andrian 2026-12-07: no Figma frame has them; 28597:82011
   is the form): not shown, not required, not in the demo data.
   "Date of going live" is **removed** (comment 2025-08-28; still drawn in an error frame — ignore).
2. **Processing Information** — regulated activity Y/N → Business or Service License (**multi-file** upload);
   geographic % split (USA, EU, Canada, Mexico, Japan, South Korea, Other); card payments in the last 24 months Y/N →
   Visa / Mastercard / AMEX / Discover per period; data breach Y/N → description; violation notice Y/N;
   current processors Y/N → Transactional data file upload (**multi-file**, at least 1; Andrian 2026-12-07, Figma 28596:58389); chargeback / refund history, average / highest ticket, delivery period;
   PCI compliant → Level 1–4 / Not Compliant / I do not know / Self certify + expected date.
   The three BlueSnap Y/N questions (Fraud/Risk Monitoring Program, Previously terminated, FTC complaint) are **removed**
   (Andrian 2026-12-07: no Figma frame has them).
3. **Merchant Transactional Data & Reserve Calculation** — 12-month volume; 3-year table (Volume, Count, Average, Highest,
   Refund %, Chargeback %); orders in advance Y/N → delayed-payment % (1 week … 12 months); purchase process;
   subscription Y/N → How often? (Monthly … Yearly); T&Cs public Y/N → upload.
4. **Proofing Documents** — Shareholder Register, Bank Account Statement, Financial Statements, Proof of Federal Tax ID / VAT,
   Certificate of Good Standing, Evidence for the Source of Funds, ID for the account signatory, Interim Financials,
   voided check / ABA-DDA letter. TODO(confirm) which are optional (Figma marks some).
5. **Authorized Signatory Attestation** — "Are you authorized to sign?"
   - **Yes** ([30243:53172](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30243-53172)):
     "Accept the terms" — BlueSnap Terms & Conditions and Privacy rows, each **Review** (opens the document), **Accept Terms**.
     Acceptance is stored with **timestamp and signer name** (Figma comment).
   - **No** ([30251:71007](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30251-71007)):
     "Send to an authorized signatory" — First Name, Last Name, Email, Note (max 100) → Sending →
     "Request sent to an authorized signer — The authorized signer will receive an email with a secure link to review and
     consent to this application. Once terms are reviewed and accepted, you'll be able to continue with the application
     for a line of credit with OatFi and complete your application." (**2026-12-07 Andrian: copy = Figma** 30251:91306,
     replaces the D-4 copy; the drawn text mentions a line of credit, TODO(confirm) for Merchant Services.) The signer follows the
     [signer flow](submission.md#authorized-signer).

All uploads: one file each, "Upload another" replaces it, except the Business or Service License and the Transactional
data file (several files).

## Business Plan tab
Figma: [28141:35114](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28141-35114) ·
[uploaded 28579:53239](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28579-53239)

"Please attach your business plan…" upload (.PDF or .DOCX). "Need help with your business plan? Answer some simple
questions to create a lean business plan — **Get Started Now**". TODO(confirm): what Get Started Now opens (not drawn);
prototype: a "Coming soon" toast.

## Figma pass 2026-12-07 (section 28582:53698, Andrian's link)
- **Initial state = the processor picker** (Andrian 2026-12-07, Figma 28597:82011): a new Financial tab opens on
  "Select a payments processor"; **Get started** = the recommended form (shown as Prysym USA, see D-3).
  Own processor: the search list picks a processor into the field (up-down icon) and a soft square **›** button next to
  it switches the tab (28597:85894); typing again drops the pick. Change → "Information will be discarded" as before.
- Picker / section titles 18px medium; Recommended pill on the card's top edge; Get started = Button xl.
- No rule between the business fields and the "Current option" box; Processing Information has a rule under its text.
- **PCI = No** → "Self certify for PCI Compliance ›" link + "Expected date for certification:" (required, TODO(confirm));
  what the link opens is not drawn → "Coming soon." toast, TODO(confirm).
- "Next 3 years estimated transaction requirements" collapses (minus / plus). 12-month volume has no placeholder.
- Uploads: PNG, JPG, GIF (Figma) + PDF (as Ownership, Andrian 2026-12-01) up to 10MB. Once a file is there the row is the
  shared File Upload Done row on the full width (doc icon, document title without "Attach the", file • size • Uploaded
  Date, Upload another / Delete — Andrian 2026-12-07 keeps this row; Figma 28596:58389 repeats the description instead).
  A re-render mid-upload keeps the file; no "required" error while a file is uploading. VAR Sheet = attach row with doc icon.
- Own processor: Duplicate Checking toggles centred; "Capture more than was Pre-Authorized" = toggle left, 12px text;
  Account type cards gray-50 without border; settlement accounts = Connectors banks — none → the "existing" card is
  disabled and "You don't have any bank account connectors set up. Start adding one by clicking Connect →" sits under it.
  Default Industry Classification has no placeholder.
- Attestation (Figma 30243:53173 … 30312:159020, the "Step 3" frames are this Financial section): terms rows 12px,
  Accept Terms = Button sm with a spinner while it runs ("No" disabled); accepted → only the two checked rows stay, both
  radios locked (Yes light blue). Sent box green-50 + green-300 border, dark title, gray text (Figma copy, 2026-12-07).
  Signer modal 512 wide, Email placeholder "example@email.com", one-line Note, Button xl footer, fields locked while sending.
  BlueSnap Privacy Policy link = bluesnap.com/legal/privacy-policy/.
- **Currency / MCC = searchable selects** (as drawn): field shows the chosen label, gray magnifier right; typing filters,
  a click opens the whole list at the current value; no match on leaving → last value back. Currency = full ISO list
  (Intl, "Name (CODE)", by name, default USD) with the **country flag** in each row and in the field (Andrian 2026-12-07
  "Poate adaugi și țări"; 2-letter prefix, EUR = EU, X.. = generic); typing a country name finds its currency
  ("Turkey" → Turkish Lira). MCC: no flags, placeholder "Select category code".
- **Date fields** (Date of Incorporation, PCI expected date) open the Enroll calendar (SEDatePicker) from the calendar
  button or a click in the field; typing MM-DD-YYYY still works. Incorporation: no date after today; PCI date: future
  allowed (10 years on, opens on this month).
- Not followed (list): Figma "Do yo accept orders in advance?" typo;
  Get started 50 / search 52 high (library 44 / 40); own-form "Processing Information" drawn with a page-size title and
  Invite people (TODO(confirm)); currency flag in the field (Andrian's request, not drawn); License drawn as one row
  (kept multi-file).
