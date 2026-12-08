---
title: Suite overview
type: suite
status: draft
last_reviewed: 2026-10-17
---

# Suite overview

The SMART suite covers the movement of payments between an organization and the parties it pays
(suppliers, consumers) and the parties that pay it. All products share one design system and one
code repository.

## Products at a glance

| Product | Role in the suite | Primary users | Layout family |
|---|---|---|---|
| **SMART Hub** | The center. Manages Payables (AP: paying out) and Receivables (AR: getting paid). | TODO: e.g. finance / AP-AR teams at the organization | Portal |
| **SMART Enroll** | Onboards users so they can get access to Hub. | TODO: who enrolls? | Enroll |
| **SMART Exchange** | Where **suppliers** (businesses) receive payments. | Suppliers | Portal |
| **Consumer Portal** | Where **consumers** (individuals) receive payments. | Consumers | Portal |
| **SMART Disburse** | Token-based flow to **disburse** (send out) a payment without a full portal. | TODO: payee receiving a token | Token flow |
| **SMART Collect** | Token-based flow to **collect** (request and receive) a payment. | TODO: payer receiving a token | Token flow |

## Opening a product in the prototype (TCDM-5294)

Each launcher link opens one product as its sample business with `?business=<id>` (`app-plans.js`; kept for the tab,
like picking it in the switcher; an unknown id changes nothing; the STP `?case=` instance is unchanged):

| Link | Business (`?business=`) | Switcher label |
|---|---|---|
| SMART Exchange portal | `abm-corp` (ABM Corp) | SMART Exchange |
| SMART Hub, Bills & Payables | `big-kahuna-burger` (Big Kahuna Burger Ltd) | SMART Hub |
| Consumer Portal | `johnny-anderson` (Johnny Anderson) | Consumer Portal |
| All products (internal) | `transcard` (Transcard) | All products |

SMART Exchange regions add `&region=us|uk` (see `products/smart-exchange/regions.md`).

## How they fit together

```mermaid
flowchart LR
  Enroll[SMART Enroll] -->|grants access| Hub[SMART Hub]
  Hub -->|AP: pay suppliers| Exchange[SMART Exchange]
  Hub -->|AP: pay consumers| Consumer[Consumer Portal]
  Hub -->|AP: token payout| Disburse[SMART Disburse]
  Hub -->|AR: token request| Collect[SMART Collect]
```

Details: [integrations.md](integrations.md).

## Layout families

| Family | Products |
|---|---|
| Portal | Hub, Exchange, Consumer Portal |
| Enroll | Enroll (portal, but with its own layout) |
| Token flow | Disburse, Collect |

Details: [layouts.md](layouts.md).
