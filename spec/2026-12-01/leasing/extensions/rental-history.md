# Rental History Extension

## Overview

The Rental History extension lets an Agent list where the Renter has lived, as
the rental history section of a typical US rental application asks, so the
Landlord can check past tenancies.

**Key features:**

- Current and previous residences, most recent first
- Each residence's address, move-in and move-out dates and monthly rent
- Whether the Renter allows the Provider to contact each past landlord
- The reason for leaving, in the Renter's words

**Dependencies:**

- [Application Session Capability](../application-session/index.md)

## Discovery

Providers advertise Rental History support in their profile:

```json
{
  "dev.openrental.leasing.rental_history": [
    {
      "version": "2026-12-01",
      "extends": "dev.openrental.leasing.application_session",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/rental-history/",
      "schema": "https://openrental.dev/schemas/2026-12-01/rental_history.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions gain a top-level
`rental_history` object. `rental_history`, its `residences[]` entries and
their addresses are [closed objects](../../reference.md#validation).

### Rental History

| Name | Type | Requirement | Description |
|---|---|---|---|
| `residences` | Array[[Residence](#residence)] | Optional | Current and previous residences, most recent first. Maximum 5 entries. |

### Residence

| Name | Type | Requirement | Description |
|---|---|---|---|
| `address` | [Address](#address) | **Required** | The residence's address. |
| `move_in_date` | string | **Required** | When the Renter moved in, as an RFC 3339 full-date. |
| `move_out_date` | string | Optional | When the Renter moved out, as an RFC 3339 full-date. Omitted for the current residence; at most one residence omits it. |
| `monthly_rent` | integer | Optional | The rent the Renter paid each month, in the currency's minor units (ISO 4217). Minimum `0`. |
| `currency` | string | Optional; **Required** with `monthly_rent` | ISO 4217 currency code of `monthly_rent`. **Pattern:** `^[A-Z]{3}$`. |
| `landlord_contact_allowed` | boolean | Optional | `true` when the Renter allows the Provider to contact this residence's landlord for a reference. |
| `reason_for_leaving` | string | Optional | Why the Renter left, or is leaving, in the Renter's words. Maximum 300 characters. |

The schema states the currency rule with `dependentRequired`: a residence with
`monthly_rent` and no `currency` is an `invalid` message.

### Address

A closed object with the six address fields of the
[postal address](https://ucp.dev/2026-08-25/schemas/common/types/postal_address.json)
type. It has no contact fields, so a name or phone number in an address is a
`400 invalid_request` transport error.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `street_address` | string | Optional | The street address. |
| `extended_address` | string | Optional | An address extension, such as an apartment number. |
| `address_locality` | string | Optional | The city or town. |
| `address_region` | string | Optional | The state or province, such as `CA`. |
| `postal_code` | string | Optional | The postal code. |
| `address_country` | string | Optional | The country, preferably as an ISO 3166-1 alpha-2 code such as `US`. |

## Residences

The schema cannot express the following rules. Providers **MUST** answer a
violation of any of them with an `invalid` message whose `path` names the
residence or member:

- `move_out_date` **MUST NOT** be earlier than `move_in_date`.
- At most one residence **MAY** omit `move_out_date`: the current one.

Residences **SHOULD** be ordered most recent first. A residence the Renter
owned, or where the Renter paid no rent, is still a residence; the Agent omits
`monthly_rent` or sends `0`.

`monthly_rent` follows the OpenRental [Amounts](../../index.md#amounts) rule:
`240000` with `USD` is $2,400.00.

## Landlord References

A past landlord is a third party who has not agreed to the protocol.

- The extension carries no landlord name, email or phone number. A Provider
  that checks references collects the landlord's contact details on its own
  site, after a handoff.
- Providers **MUST NOT** contact a past landlord about a residence whose
  `landlord_contact_allowed` is absent or `false`.
- Providers **MUST NOT** treat a missing reference as a negative one.

## Operations

The extension adds no operations. `rental_history` travels on Create and
Update Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session replaces `residences` as
  a whole array. Omitting `rental_history` clears it.

**Response behavior:**

- Providers echo the stored `rental_history` object.
- Rule violations are `invalid` messages whose `path` names the residence or
  member, such as `$.rental_history.residences[0].move_out_date`.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **SHOULD** send the residences of the last two to three years, or the number
  the Provider asks for in a `missing` message.
- **MUST** set `landlord_contact_allowed` to `true` only when the Renter has
  agreed to a reference check for that residence.
- **MUST NOT** put eviction details, court records or a landlord's contact
  details in `reason_for_leaving`.

### Provider

- **MAY** answer a session with too short a rental history with a `missing`
  message on `$.rental_history.residences`, so the Agent can ask the Renter
  for more.
- **SHOULD** show `reason_for_leaving` to the Landlord as the Renter's own
  words.

## Examples

### Current and Previous Residence

The Renter has rented in Oakland since June 2023 and lived in Sacramento
before that. Both landlords may be contacted.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=rental_history -->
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
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "900 Harrison St",
          "extended_address": "Apt 4",
          "address_locality": "Oakland",
          "address_region": "CA",
          "postal_code": "94607",
          "address_country": "US"
        },
        "move_in_date": "2023-06-01",
        "monthly_rent": 240000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Closer to a new job"
      },
      {
        "address": {
          "street_address": "1520 P St",
          "address_locality": "Sacramento",
          "address_region": "CA",
          "postal_code": "95814",
          "address_country": "US"
        },
        "move_in_date": "2020-08-15",
        "move_out_date": "2023-05-31",
        "monthly_rent": 165000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Moved for work"
      }
    ]
  }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=rental_history -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }]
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
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "900 Harrison St",
          "extended_address": "Apt 4",
          "address_locality": "Oakland",
          "address_region": "CA",
          "postal_code": "94607",
          "address_country": "US"
        },
        "move_in_date": "2023-06-01",
        "monthly_rent": 240000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Closer to a new job"
      },
      {
        "address": {
          "street_address": "1520 P St",
          "address_locality": "Sacramento",
          "address_region": "CA",
          "postal_code": "95814",
          "address_country": "US"
        },
        "move_in_date": "2020-08-15",
        "move_out_date": "2023-05-31",
        "monthly_rent": 165000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Moved for work"
      }
    ]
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

### Rent Without a Currency

The Agent sends a monthly rent without its currency. The Provider stores the
session, keeps it `incomplete`, and returns an `invalid` message that names
the missing currency.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=rental_history expect=invalid -->
```json
{
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "900 Harrison St",
          "extended_address": "Apt 4",
          "address_locality": "Oakland",
          "address_region": "CA",
          "postal_code": "94607",
          "address_country": "US"
        },
        "move_in_date": "2023-06-01",
        "monthly_rent": 240000
      }
    ]
  }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=rental_history expect=invalid -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "incomplete",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "900 Harrison St",
          "extended_address": "Apt 4",
          "address_locality": "Oakland",
          "address_region": "CA",
          "postal_code": "94607",
          "address_country": "US"
        },
        "move_in_date": "2023-06-01",
        "monthly_rent": 240000
      }
    ]
  },
  "messages": [
    {
      "type": "error",
      "code": "invalid",
      "path": "$.rental_history.residences[0].currency",
      "content": "Add the currency of the monthly rent.",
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
