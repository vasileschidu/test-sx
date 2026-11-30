# SX: Region setting (US / CA / UK) (TCDM-5267)

One country setting for the token flows (Onboarding with payment, Preboarding). `?region=us|ca|uk` is remembered for the
tab (`sessionStorage sx-region`); no parameter keeps the last one; US is the default and unchanged.
Code: `src/scripts/sx-region.js` (`SXRegion.region`, `SXRegion.config`, `SXRegion.CONFIG`). Pages read the config; no per-page copies.

| | US | Canada | UK |
| --- | --- | --- | --- |
| Language | English | Canadian French (`?region=ca`) and English (`?region=ca&lang=en`, no pack, remembered per tab) | English (UK) |
| Currency | USD | CAD | GBP (amounts via `SXEnroll.money`, `SXEnroll.currency`) |
| Business ID | TIN | Business Number (9 digits) | Company Registration Number |
| Region field | State | Province / Territory | none |
| City label | City | City | City/Town |
| Postal code | Zip, 5 digits | Postal Code `A0A 0A0` (mask + validation) | Postcode `SW1A 1AA` (saved with the space) |
| Phone | flag, `+1` | flag, `(000) 000-0000`, `+1` | flag, `0000 000000`, `+44`, first digit not 0 |

Done: config table, currency, business ID label / validation, Canada address + phone + postal fields in the Preboarding
form and summary, UK fields (TCDM-5268).
Open (follow-ups): per-region payment methods (UK FPS + External Check, CA EFT / External Check / Virtual Card: no Figma),
Canada in Onboarding with payment (Business Details, Update dialog), the SMART Exchange portal (supplier-portal.html has
no region script, so amounts there stay USD), demo-case country picker.

## Canada EFT (TCDM-5270, same pattern as UK FPS)
- Send to Bank Account = **EFT** in Canada (`src/scripts/sx-ca-bank.js`, `SXCaBank`): bank step with **Company Name (Account Holder)**, **Transit Number** (5 digits), **Institution Number** (3), **Account Number** (7-12) and Confirm Account Number; no CoP. French: Nom de l'entreprise (titulaire du compte), Numéro de transit, Numéro d'institution, Numéro de compte.
- Almost Done (Preboarding and Onboarding with payment): Business Details (Business Number) + Payment Method Details with the same labels.
- Successful page: Payment method "Bank Transfer - EFT" (fr: Virement bancaire - EFT), no bank rows.
- TODO(confirm): labels and digit rules (no Figma for Canada in the SX flows).
