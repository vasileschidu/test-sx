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
Canada in Onboarding with payment (Business Details, Update dialog), the SMART Exchange portal in Canada (amounts stay USD there; UK is done, see below), demo-case country picker.

## Canada EFT (TCDM-5270, same pattern as UK FPS)
- Send to Bank Account = **EFT** in Canada (`src/scripts/sx-ca-bank.js`, `SXCaBank`): bank step with **Company Name (Account Holder)**, **Transit Number** (5 digits), **Institution Number** (3), **Account Number** (7-12) and Confirm Account Number; no CoP. French: Nom de l'entreprise (titulaire du compte), Numéro de transit, Numéro d'institution, Numéro de compte.
- Almost Done (Preboarding and Onboarding with payment): Business Details (Business Number) + Payment Method Details with the same labels.
- Successful page: Payment method "Bank Transfer - EFT" (fr: Virement bancaire - EFT), no bank rows.
- TODO(confirm): labels and digit rules (no Figma for Canada in the SX flows).

## Canada: This isn't my business, CoP, footer (TCDM-5270 follow-up)
- **This isn't my business** (and Edit in Onboarding with payment) works as for the UK: confirm dialog, "Update Your Information" (Country read-only Canada, Address Lines 1-3, City, Province / Territory, Postal Code `A0A 0A0`, first / last name, email, `(000) 000-0000` phone with `+1`), then the Thank you page, in English and French (`SXUkBusiness` is region aware: `isActive()`, config from `SXRegion.config`). Province / Territory is a native select in the dialog (the pages don't load el-select): TODO(confirm).
- **CoP on the EFT step**: Next runs the same Confirmation of Payee check and dialogs as the UK step (`SXUkBank.cop`), with a French translation; the demo outcome bar (`?cop=`) applies too. The name and type checks read a "Business" account type. TODO(confirm): CoP is a UK scheme; Canada has no equivalent.
- **Footer**: in Canadian French the footer is two rows (Powered by Transcard, then the terms links).
- Amounts in Canada read "$3,526.00 CAD" (the "$" is shared with the US, so the code is added; a small CAD label next to the amount on the payment cards). French keeps the English number format (TODO(confirm): "3 526,00 $ CAD").
- Fixed: the Canadian postal code pattern rejected valid codes with an `H` in the third position.

## Canada demo addresses
In `?region=ca` the supplier and the payer / buyer addresses are random Canadian addresses (8 in `sx-region.js`, `CA_ADDRESSES`), picked once per tab (sessionStorage `sx-ca-addr`) so every page of a flow shows the same ones; the payer one is never the supplier one. No US sample address in the Canadian flows (the SMART Exchange portal still has no region script).

## Payment methods per region (decided 2026-11-30)
Matches the ticket table, in Onboarding with payment and Preboarding:
- **US**: Card only.
- **UK**: Send to Bank Account (FPS) + Request an External Check (no Card; Preboarding preselects the bank row).
- **Canada**: Accept Virtual Card (the card row, "Accept Payer's Virtual Card" in Preboarding) + Send to Bank Account (EFT) + Request an External Check (fr: Demander un chèque externe).

## SMART Exchange portal, UK (TCDM-5273)
- UK copy of the portal: `src/pages/sx-portal-uk/supplier-portal.html` (own folder so the filename the shell keys on stays; `<base href="../dashboard/">` points links and assets back at `dashboard/`). The US page is unchanged. Keep the copy in step with it.
- **Data**: its own dataset `src/data/exchanges-uk.json` (`dataset: "exchanges-uk"`, own overrides key): UK customers with UK addresses (London, Manchester, Edinburgh...), supplier Pinnacle Group at 14 Westbourne Grove, London W2 5RH (the UK flow sample), payer Horizon Inc at 30 St Mary Axe, London EC3A 8EP (`SXRegion.CONFIG.uk.payerAddress`, now also used by the UK Onboarding / Preboarding flows), bank accounts with Sort Code + account number (Barclays, HSBC UK), cheque addresses in London / Manchester. The invoice PG-3526 of Horizon Inc is the £3,526.00 payment of the UK flow.
- **Currency**: `EXCHANGES_TABLE_CONFIG.currency = "GBP"` (`exchanges-table.js`, `PAGE_CURRENCY`): **£1,234.56 GBP** in the Payments table (all tabs), the extended row, Get paid, the confirm step, the submit success dialog, and the amount filter (£).
- **Payment methods = the UK flow**: no card (the card rows of the US data are FPS, the Payer's Card / Quick Pay option is removed); Get paid offers **Bank Account (FPS)** and **Request an External Cheque**. Wording from `src/pages/sx-portal-uk/uk.json` via `sx-region.js` (ACH -> FPS, Routing Number -> Sort Code, Check -> Cheque, Zip / Postal Code -> Postcode). Check address dialog: no State, country GB, "London W2 5RH" split into city + postcode.
- Bank Transfer shows **(GBP)** on the confirm step and the success dialog. TODO(confirm): wording; FPS processing notes in `uk.json` are TODO(confirm).
- Entry points: after Onboarding with payment / Preboarding in `?region=uk`, "Go to SMART Exchange" / the link on Account Created open the UK portal.
- Not in scope: sidebar links from the UK portal go to the US pages; the shell's "Automated Card Processing" banner (STP) still shows; terms text and the activity-log users are the US sample.
