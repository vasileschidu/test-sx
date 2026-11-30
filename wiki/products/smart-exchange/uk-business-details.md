# SX UK: Business Details (TCDM-5268)

Part of TCDM-5265 (UK first). Prototype: `?region=uk` on `sx-onboarding/confirm-business-details.html`
(Onboarding with payment) and `sx-preboarding/business-details.html` (Preboarding). Code: `src/scripts/sx-uk-business.js`.
No Figma frame yet: layout follows the existing Preboarding form / details card; marked TODO(confirm).

## Business Information on File (Onboarding with payment)
Business Legal Name, Business Address, **Company Registration Number**, Primary Contact Name / Email / Phone.
**Edit** (top right of the grey box, UK) opens "Update Your Information" (Figma [R3] 26820:50461), pre-populated; Confirm saves in place.

**This isn't my business** (Figma 26820:50344): confirm dialog "Please Provide Your Business Information" (Update / Cancel)
-> "Update Your Information" -> Confirm -> full page "Thank you for the update!" (`business-updated.html`: buyer name,
buyer email, reference code). The payment cancellation is only recorded (`enrol.businessUpdated`).
TODO(confirm): buyer email and transaction id are sample values; the envelope icon is drawn inline.

## Update Your Information
| Section | Field | Rule |
| --- | --- | --- |
| Business Information | Business Legal Name | mandatory |
| Business Address | Country | read-only, greyed GB flag + "United Kingdom" |
| | Address Line 1 | mandatory |
| | Address Line 2 / 3 | optional |
| | City/Town | mandatory |
| | Postcode | mandatory; mask `SW1A 1AA`; UK validation; **kept with the space** (`CH4 8SS`) |
| Contact Information | Business Email Address | mandatory; `you@email.com` |
| | Business Phone Number | optional; GB flag; `0000 000000`; first digit not 0; `7741 875498` saved as `+447741875498` |

Saving changes the Global Party (country UK, subdivision #40182): simulated here by updating the demo case.

## Preboarding (TODO(confirm))
Same address and phone fields inline in the existing form; Company Registration Number (optional, 8 characters) replaces the TIN.
**This isn't my business** runs the same flow as Onboarding (confirm dialog -> Update Your Information -> `sx-preboarding/business-updated.html`,
reference code = the invitation's `referenceCode`); Confirm also saves the updated business in the Preboarding state.

## Open
- Postcode validation reference (the source says "see here" without a link): the standard UK postcode pattern is used.

## TCDM-5269 (Preboarding: Business Information on File)
Checked against the ticket: Primary Contact Information (names, email, phone `0000 000000` -> `+44`), Business Information
(legal name, DBA with tooltip + "Use Business Legal Name as DBA", Company Registration Number optional), Business Address
(tooltip, read-only UK country, Lines 1-3, City/Town, Postcode with mask, validation and the space kept). Errors: required
fields, valid email, no leading 0 in the phone, 10 digits, valid UK postcode. The summary and the form show the UK demo
party also when opened directly (`SXPreboarding.business` reads `SXRegion.config.sample`). Out of scope here: the invite
email, creating the Global Party (no API in the prototype).

## TCDM-5270 (UK FPS: Bank Transfer details, Almost Done, receipt)
Decided with the product owner (2026-11-30):
- **FPS = the Bank Account payment method.** The bank step is the standard one with the UK field names (Name on Account, Account Type, Sort Code, Account Number, Confirm Account Number) and the CoP check on Next (TCDM-5266).
- **Almost Done** (the step after Create an Account, both flows): UK Business Details (Company Registration Number, UK address, +44 phone) and Payment Method Details with the bank step's labels: Name on Account, Account Type, Sort Code, Account Number (`SXUkBank.fields(bank)`).
- **Successful page** (Onboarding with payment): ACH becomes FPS, so Payment method reads "Bank Transfer - FPS". No bank rows there (Name on Account, Account Type, Sort Code, Account Number are only in Almost Done).

## TCDM-5271 (UK External Check: Request Check page and Almost Done)
Built from the ticket's "Assumed (same as Canada, with UK address fields)", also for Canada:
- **Request an External Check** (UK and Canada name; Preboarding `paper-check.html`, Onboarding with payment `request-check.html`, new, UK / Canada only): Business Address read-only; checkbox "Billing Address is the same as Business Address"; unticked shows the regional address fields (UK: Country read-only, Address Line 1-3, City/Town, Postcode with the space; Canada: Province / Territory, Postal Code). In Onboarding the "Request a Paper Check" row now goes to this page for UK and Canada (US still goes straight to Create Account).
- **Almost Done**: Business Details (+ Primary Contact), the banner "The cheque will be mailed to the address provided below. If address is wrong, please contact us (Contact Us dialog) or select different payment method (back to Choose Payment Method)." and the Billing Address.
- TODO(confirm): External Check is offered in the UK token flow; the "cheque" wording (UK pack: Cheque; Canada English uses "cheque" in the banner too, the page title keeps "Check" in en-CA).
