# SX UK: Business Details (TCDM-5268)

Part of TCDM-5265 (UK first). Prototype: `?region=uk` on `sx-onboarding/confirm-business-details.html`
(Onboarding with payment) and `sx-preboarding/business-details.html` (Preboarding). Code: `src/scripts/sx-uk-business.js`.
No Figma frame yet: layout follows the existing Preboarding form / details card; marked TODO(confirm).

## Business Information on File (Onboarding with payment)
Business Legal Name, Business Address, **Company Registration Number**, Primary Contact Name / Email / Phone.
**Edit** opens "Update Your Information", pre-populated from party data. **This isn't my business** keeps its existing
behaviour (Contact Us; party not updated, SX token revoked). The ticket also lists it as an opener of the modal: to confirm.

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

## Open
- Postcode validation reference (the source says "see here" without a link): the standard UK postcode pattern is used.
- Whether **This isn't my business** should open the modal.
