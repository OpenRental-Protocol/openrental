# Financials Extension

## Overview

The Financials extension lets an Agent pass the Renter's self-reported gross
income, other income and credit score range on a rental application, so a
Landlord can judge affordability before tenant screening.

**Key features:**

- Income as an amount in minor units with a monthly or yearly period
- Other income besides the main job, by source
- Credit score as a range or a FICO (Fair Isaac Corporation) band
- Self-reported figures only; never a credit report

**Dependencies:**

- [Application Session Capability](../application-session/index.md)

## Discovery

Providers advertise Financials support in their profile:

```json
{
  "dev.openrental.leasing.financials": [
    {
      "version": "2026-12-01",
      "extends": "dev.openrental.leasing.application_session",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/financials/",
      "schema": "https://openrental.dev/schemas/2026-12-01/financials.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions gain a top-level
`financials` object. `financials`, `income`, `other_income[]` entries and
`credit_score_range` are [closed objects](../../reference.md#validation).

### Financials

| Name | Type | Requirement | Description |
|---|---|---|---|
| `income` | [Income](#income) | Optional | The Renter's gross income from the main job. |
| `other_income` | Array[[Other Income](#other-income)] | Optional | Income besides the main job. Maximum 5 entries. |
| `credit_score_range` | [Credit Score Range](#credit-score-range) | Optional | The Renter's credit score, as a band or a range. |

### Income

| Name | Type | Requirement | Description |
|---|---|---|---|
| `amount` | integer | **Required** | Gross income earned in one `period`, in the currency's minor units (ISO 4217). Minimum `0`. |
| `currency` | string | **Required** | ISO 4217 currency code. **Pattern:** `^[A-Z]{3}$`. |
| `period` | string | **Required** | **Enum:** `month`, `year`. |

### Other Income

| Name | Type | Requirement | Description |
|---|---|---|---|
| `source` | string | **Required** | Where the income comes from. Open vocabulary; see [Other Income Sources](#other-income-sources). |
| `amount` | integer | **Required** | Gross income from this source in one `period`, in the currency's minor units (ISO 4217). Minimum `0`. |
| `currency` | string | **Required** | ISO 4217 currency code. **Pattern:** `^[A-Z]{3}$`. |
| `period` | string | **Required** | **Enum:** `month`, `year`. |

### Credit Score Range

| Name | Type | Requirement | Description |
|---|---|---|---|
| `band` | string | Optional | FICO band. **Enum:** `poor`, `fair`, `good`, `very_good`, `exceptional`. |
| `min` | integer | Optional | Lowest score in the range. Minimum `300`, maximum `850`. |
| `max` | integer | Optional | Highest score in the range. Minimum `300`, maximum `850`. |

A credit score range carries either `band` alone, or `min` and `max`
together, never both. The schema expresses this with `oneOf`, so any other
combination is an `invalid` message on `$.financials.credit_score_range`.

## Income

`amount` follows the [Amounts](../../index.md#amounts) rule, self-reported
figures included: `9600000` with `USD` is $96,000.00.

`period` is a closed set:

| Period | Meaning |
|---|---|
| `month` | The amount earned in one calendar month. |
| `year` | The amount earned in one year. |

- Agents **MUST** convert any other pay frequency into `month` or `year`
  before sending. Weekly pay becomes `month` as weekly × 52 ÷ 12. Hourly pay
  needs the Renter's usual hours, so the Agent asks the Renter.
- Providers **MUST** accept both periods and convert between them (× 12 or
  ÷ 12) when they need one.
- Any other `period` value is an `invalid` message on
  `$.financials.income.period`.

The same rules apply to every `other_income[]` entry.

## Other Income Sources

Rental applications ask for income besides the main job, such as a second job,
benefits or child support. `source` is an open vocabulary. Consumers **MUST**
tolerate values they do not recognize and show them as given.

| Value | Meaning |
|---|---|
| `part_time_job` | A second or part-time job. |
| `self_employment` | Income from work the Renter does for themselves, besides the main job. |
| `benefits` | Government benefits, such as Social Security or disability benefits. |
| `investments` | Interest, dividends or rental income. |
| `child_support` | Child support or alimony the Renter receives. |
| `other` | Any other source. |

- Agents **MUST NOT** repeat the main job's income in `other_income`.
- Providers **SHOULD** show each source to the Landlord separately, and
  **MAY** add the amounts to `income` when comparing with the monthly rent.
- An Agent **MAY** send a source the Renter does not want to name as `other`.
  Under many state and local laws, a source of income such as a housing
  voucher is protected; Providers **MUST NOT** refuse an applicant because of
  the source of lawful income where those laws apply.

## Credit Score Bands

`band` uses the five score ranges FICO publishes for its 300–850 scale. `band`
is a closed set, so any other value is an `invalid` message.

| `band` | Range | Name |
|---|---|---|
| `poor` | 300–579 | Poor |
| `fair` | 580–669 | Fair |
| `good` | 670–739 | Good |
| `very_good` | 740–799 | Very Good |
| `exceptional` | 800–850 | Exceptional |

Renters usually know their band rather than their exact score. Agents
**SHOULD** send `band` alone when the Renter states one, and `min` and `max`
only when the Renter gives numbers.

- `min` **MUST NOT** be greater than `max`. The schema cannot express this, so
  Providers answer a violation with an `invalid` message on
  `$.financials.credit_score_range`.
- A Provider that needs a band and receives a range derives the band itself.
- A score from another model on the same 300–850 scale, such as VantageScore,
  is sent as the FICO band that contains it.

## Self-Reported Data

Financials are the Renter's own statements.

- Providers **MUST NOT** present `financials` to the Landlord as verified.
- Providers that need verified income or a credit report **MUST** obtain it
  through their own tenant screening flow, reached through a handoff with
  `screening_consent_required` (see [Reference](../../reference.md#message-codes)).
- Agents **MUST NOT** send a credit report, bank data or account numbers in any
  field.

## Inquiries and Tour Requests

The extension extends application sessions only. Of the listing sites that
send leads, only Site A sends income and a credit score with inquiries and
tour requests, so those fields live in Site A's own
[`example.site-a.leasing.lead`](../../provider-extensions.md#site-a-lead-details)
example. That example reuses this extension's Income and Credit Score Range
types, so an Agent fills them the same way.

A `financials` field on an inquiry or tour request is not part of any active
extension. The Provider drops it, stores nothing, and answers with an `info`
message `field_ignored`.

## Operations

The extension adds no operations. `financials` travels on Create and Update
Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session that omits `financials`
  clears it.
- **Whole array**: `other_income` is replaced as a whole array.

**Response behavior:**

- Providers echo the stored `financials` object.
- A credit score range with both a band and a range, or with `min` greater
  than `max`, is an `invalid` message with `severity: recoverable`.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **SHOULD** send the band rather than a narrower range the Renter is unsure
  of.

### Provider

- **SHOULD** compare gross income with the listing's monthly rent over the
  same period, as in the common rule of income at 3× the monthly rent.
- **MUST NOT** treat a missing `financials` object as a refusal to share. The
  Agent might not have the data.

## Examples

### Yearly Income, Other Income and a Band

The Renter has a gross income of $96,000 a year from the main job, earns $800
a month from a part-time job, and has a Very Good credit score.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=financials -->
```json
{
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "other_income": [
      { "source": "part_time_job", "amount": 80000, "currency": "USD", "period": "month" }
    ],
    "credit_score_range": { "band": "very_good" }
  }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=financials -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.financials": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "ready_for_complete",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "other_income": [
      { "source": "part_time_job", "amount": 80000, "currency": "USD", "period": "month" }
    ],
    "credit_score_range": { "band": "very_good" }
  },
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Band and Range Together

The Agent updates a session with the `good` band and a range. The Provider
stores the session, keeps it `incomplete`, and returns an `invalid` message.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=financials expect=invalid -->
```json
{
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "financials": {
    "income": { "amount": 800000, "currency": "USD", "period": "month" },
    "credit_score_range": { "band": "good", "min": 700, "max": 760 }
  }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=financials expect=invalid -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.financials": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "incomplete",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "financials": {
    "income": { "amount": 800000, "currency": "USD", "period": "month" },
    "credit_score_range": { "band": "good", "min": 700, "max": 760 }
  },
  "messages": [
    {
      "type": "error",
      "code": "invalid",
      "path": "$.financials.credit_score_range",
      "content": "Send either band, or min and max, not both.",
      "severity": "recoverable"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:05:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:05:00Z"
}
```
