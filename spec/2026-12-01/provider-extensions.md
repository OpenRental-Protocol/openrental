# Provider Extensions

## Overview

A **provider extension** is an extension a Provider defines under its own
domain to carry fields no official extension covers. It is declared and
negotiated like any other extension, with one OpenRental naming rule that keeps
fields from two Providers from colliding.

**Key features:**

- A Provider publishes a schema and declares it, with no specification release
- The extension is active only when the Agent declares it too
- One prefixed top-level field per extension, so names never collide
- A path to promotion into an official `dev.openrental.leasing.*` extension

This page states which fields belong in the core, in official extensions and
in provider extensions, then shows two worked examples: the lead details of the
concept provider Site A (introduced under
[Lead Fields by Listing Site](#lead-fields-by-listing-site)), and the renter
profile of the fictional Provider Example Rentals.

## Core, Official and Provider Extensions

OpenRental puts a field in the layer that matches how widely listing sites
collect it. A field moves to a wider layer only when more sites adopt it.

- **Core**: a field belongs in a capability's core schema only when the leads
  of every listing site carry it.
- **Official extension**: a field belongs in a `dev.openrental.leasing.*`
  extension when more than one listing site collects it, or when every US
  rental application asks for it. Application-only extensions extend
  application sessions alone.
- **Provider extension**: a field that only one Provider collects belongs in
  that Provider's own extension, even when the field is common in that
  Provider's product.

The layers today:

| Layer | Fields |
|---|---|
| Core, on sessions, tours and inquiries | `listing` (`url`, `id`, `unit`, `model_id`), `renter` (`first_name`, `last_name`, `email`, `phone_number`), `message`, `consent`, `client_reference` |
| [Move](leasing/extensions/move.md), on sessions, tours and inquiries | `move_in_date`, which Site A and Site C both send |
| [Household](leasing/extensions/household.md), on sessions | `occupants[]` by role and adult or minor, `occupant_count`, `pets[]` |
| [Financials](leasing/extensions/financials.md), on sessions | `income`, `other_income[]`, `credit_score_range` |
| [Employment](leasing/extensions/employment.md), on sessions | `status`, `employer`, `job_title`, `start_date` |
| [Rental History](leasing/extensions/rental-history.md), on sessions | `residences[]` |
| [Vehicles](leasing/extensions/vehicles.md), on sessions | `vehicles[]` |
| [Conversation](leasing/extensions/conversation.md), on inquiries, tours and applications | Protocol behavior, not lead data |
| [`example.site-a.leasing.lead`](#site-a-lead-details) (example) | `site_a_lead`: lead fields only Site A carries |
| [`com.example.leasing.renter_profile`](#example-rentals-renter-profile) (example) | `example_renter_profile`: `tour_availability` |

### Lead Fields by Listing Site

The table uses three concept listing sites, Site A, Site B and Site C, whose
leads are modeled on those that large US listing sites send landlords. They are
examples, not real services. Site B and Site C send only the Renter's name,
email address, phone number, message, the listing and their own IDs; Site C also sends a move-in
date. Site A sends much more, on every lead type.

| Lead field | Site A | Site B | Site C | OpenRental |
|---|---|---|---|---|
| Listing and unit | Yes | Yes | Listing only | Core `listing` |
| Name, email address, phone number | Yes | Yes | Yes | Core `renter` |
| Message | Yes | Yes | Yes | Core `message` |
| Lead or message ID | Yes | Yes | Yes | Core `client_reference` |
| Move-in date | Yes | — | Yes | `move.move_in_date` |
| Move-in timeframe, lease length | Yes | — | — | `site_a_lead` |
| Where the Renter moves from, and why | Yes | — | — | `site_a_lead` |
| Self-introduction | Yes | — | — | `site_a_lead` |
| Smoker | Yes | — | — | `site_a_lead` |
| Pets | Yes | — | — | `site_a_lead` on inquiries and tours; `pets[]` on sessions |
| Income, credit score range | Yes | — | — | `site_a_lead` on inquiries and tours; `financials` on sessions |
| Employment | Yes | — | — | `site_a_lead` on inquiries and tours; `employment` on sessions |
| Bedrooms, bathrooms, property types, neighborhoods, parking sought | Yes | — | — | `site_a_lead` |
| Occupant count | — | — | — | `occupant_count` on sessions, where rental applications ask for it |
| Tour availability | — | — | — | Time windows to book a tour inside: official `tour_booking`. Any other availability: a provider extension, such as `example_renter_profile` |

Pets, income, credit score and employment appear twice. On a rental
application they are official, because every US rental application asks for
them. On inquiries and tour requests only Site A sends them, so there they
travel in Site A's extension, which reuses the official types.

## Defining an Extension

A Provider defines an extension in the same way as an official one:

1. Name it in reverse-domain form under a domain the Provider controls, such
   as `com.example.leasing.pet_screening`.
2. Publish a JSON Schema on that domain. For each parent, the schema's `$defs`
   has an entry keyed by the parent's full name that composes the parent schema
   with `allOf` and adds the new field.
3. Declare the extension in `/.well-known/ucp` with `version`, `schema`, an
   optional `spec`, and `extends`.
4. Agents that want to send or read the field declare the same name in their
   profile.
5. Negotiation activates it only when both sides list it, as for any extension
   (see [Negotiation](index.md#negotiation)). The response's
   `ucp.capabilities` shows it.

The `schema` URL **MUST** be served from the domain the name comes from:
`com.example.*` is served from `example.com` or a name-aligned subdomain, as
described in
[Authority Binding](https://ucp.dev/2026-08-25/specification/overview/#authority-binding)
in the Universal Commerce Protocol (UCP) specification. An Agent **MUST**
reject a declaration whose `schema` host does not match.

## Field Naming

A naming rule keeps two Providers from defining the same top-level field
(OpenRental addition).

- A provider extension **MUST** add exactly one top-level field to each parent.
- The field **MUST** be named `<provider>_<name>` in snake_case.
- `<provider>` is the label of the extension name's authority that sits just
  inside the public suffix, with hyphens replaced by underscores. For
  `com.example.leasing.pet_screening` it is `example`; for
  `example.rent-hub.leasing.parking` it is `rent_hub`; for
  `uk.co.example.leasing.deposit` it is `example`.
- `<name>` is the last label of the extension name.
- A provider extension **MUST NOT** define `ucp`, any core field, or any field
  of an official extension.
- Message codes the Provider defines use the same `<provider>_` prefix.

| Extension name | Field |
|---|---|
| `example.site-a.leasing.lead` | `site_a_lead` |
| `com.example.leasing.renter_profile` | `example_renter_profile` |
| `example.rent-hub.leasing.parking` | `rent_hub_parking` |

Every amount in the field follows the [Amounts](index.md#amounts) rule.

## Inactive Extensions

A field from an extension that is not active on the resource is dropped, never
stored, and answered with an `info` message `field_ignored` (OpenRental
addition).

When a Provider needs the data but the Agent did not declare the extension, the
Provider **MUST NOT** refuse the request outright.

- On an application session, the Provider adds a `more_information_required`
  `warning` before Complete. Complete then answers `requires_escalation` with
  a `more_information_required` error and a `continue_url`, where the Renter
  supplies the data on the Provider's site (see
  [Renter Steps](leasing/application-session/index.md#renter-steps)).
- On an inquiry or tour request, which has no handoff status, the Provider
  **MUST** create the resource and deliver it to the Landlord without that
  data. It **MUST NOT** answer with `missing`, `listing_unavailable` or any
  other error for the absent extension. The Landlord asks the Renter for the
  data later, through [Conversation](leasing/extensions/conversation.md) when
  it is active, or on a channel the `consent.contact` flags allow.

## Promotion

When several Providers adopt similar fields, the fields **MAY** be promoted
into an official `dev.openrental.leasing.*` extension in a later version.

- During the transition, Providers **SHOULD** declare both the provider
  extension and the official one.
- Agents **SHOULD** prefer the official extension when both are active.
- A Provider **MAY** drop its own extension once Agents have moved to the
  official one.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **SHOULD** declare a provider extension only when it can fill the field
  from data the Renter approved.
- **MUST** validate the field against the Provider's published schema before
  sending it.
- **MUST** send a value in the official extension, not the provider
  extension, when both carry it on the same resource.

### Provider

- **SHOULD** close objects that carry personal data, as official extensions
  do.
- **SHOULD** reuse official types, such as Financials' Income, inside its own
  field instead of defining new shapes for the same data.
- **SHOULD** publish a human-readable `spec` page for the extension.
- **MUST** keep a published extension version unchanged. Changes go into a
  new version.

## Site A Lead Details

`example.site-a.leasing.lead` is an example of how Site A could carry the lead
fields only it collects. Site A publishes the schema on its own domain; the
copy here,
[`example.site-a.leasing.lead.json`](example.site-a.leasing.lead.json),
is an illustration and not an OpenRental schema. The field is
`site_a_lead`: `example`, a top-level domain reserved for documentation, is
the public suffix and `site-a` the label inside it, with the hyphen replaced
by an underscore.

### What It Carries

Site A, as modeled here, asks renters more questions on every lead type than
Site B and Site C do: a move-in timeframe, the lease length, where they live
now and why they are moving, a self-introduction, whether they smoke, their
pets, income, credit score and job, and what they are searching for. Only one
site collects each of these fields, so each belongs in that site's extension,
and `site_a_lead` holds them in one object on inquiries, tour requests and
application sessions.

On an application session, the official [Household](leasing/extensions/household.md),
[Financials](leasing/extensions/financials.md) and
[Employment](leasing/extensions/employment.md) extensions carry pets, income,
credit score and job. Agents send those there, as the Guidelines require, and
use `site_a_lead` on a session only for the remaining Site A fields.

### Declaration

```json
{
  "example.site-a.leasing.lead": [
    {
      "version": "2026-12-01",
      "extends": [
        "dev.openrental.leasing.inquiry",
        "dev.openrental.leasing.tour_request",
        "dev.openrental.leasing.application_session"
      ],
      "spec": "https://site-a.example/openrental/2026-12-01/lead",
      "schema": "https://site-a.example/openrental/2026-12-01/lead.json"
    }
  ]
}
```

### Site A Lead Fields

`site_a_lead` is an open object in the example schema. A published schema
**SHOULD** close it, because it carries income and credit data (see
[Guidelines](#guidelines)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `move_in_timeframe` | string | Optional | How soon the Renter wants to move. Open vocabulary; well-known values: `asap`, `week`, `two_weeks`, `month`, `two_months`, `flexible`. |
| `lease_length_months` | integer | Optional | The lease term the Renter wants, in months. Minimum `1`, maximum `36`. |
| `moving_from` | object | Optional | Where the Renter lives now: `address_locality`, `address_region` and `address_country`, named as in the [postal address](https://ucp.dev/2026-08-25/schemas/common/types/postal_address.json) type. No street address. |
| `reason_for_moving` | string | Optional | Why the Renter is moving, in the Renter's words. Maximum 300 characters. |
| `introduction` | string | Optional | A short self-introduction to the Landlord. Maximum 2000 characters. |
| `smoker` | boolean | Optional | `true` when anyone in the household smokes. |
| `pets` | Array[Pet] | Optional | Pets, as in Household's [Pet](leasing/extensions/household.md#pet). Maximum 10 entries. |
| `income` | Income | Optional | Gross income, as in Financials' [Income](leasing/extensions/financials.md#income). |
| `credit_score_range` | Credit Score Range | Optional | As in Financials' [Credit Score Range](leasing/extensions/financials.md#credit-score-range). |
| `employment` | Employment | Optional | As in the [Employment](leasing/extensions/employment.md#employment) extension. |
| `search_preferences` | object | Optional | What the Renter searches for: `bedrooms` (`0` is a studio), `bathrooms` (multiples of `0.5`), `property_types[]` (`apartment`, `condo`, `house`, `townhouse`, `room`, `other`), `neighborhoods[]` and `parking` (`none`, `street`, `garage`, `off_street`, `any`). Open vocabularies. |
| `application_fee` | object | Response only | On application sessions: the fee Site A charges at `continue_url`, with `amount` (minor units), `currency` and `refundable`. |

The abridged schema below composes each parent and reuses the official types by
reference.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://site-a.example/openrental/2026-12-01/lead.json",
  "name": "example.site-a.leasing.lead",
  "version": "2026-12-01",
  "requires": {
    "protocol": { "min": "2026-08-25" },
    "capabilities": {
      "dev.openrental.leasing.inquiry": { "min": "2026-12-01" },
      "dev.openrental.leasing.tour_request": { "min": "2026-12-01" },
      "dev.openrental.leasing.application_session": { "min": "2026-12-01" }
    }
  },
  "$defs": {
    "dev.openrental.leasing.inquiry": {
      "allOf": [
        { "$ref": "https://openrental.dev/schemas/2026-12-01/inquiry.json" },
        {
          "type": "object",
          "properties": {
            "site_a_lead": {
              "$ref": "#/$defs/site_a_lead",
              "ucp_request": { "create": "optional", "update": "optional" }
            }
          }
        }
      ]
    },
    "site_a_lead": {
      "type": "object",
      "properties": {
        "move_in_timeframe": { "type": "string" },
        "lease_length_months": { "type": "integer", "minimum": 1, "maximum": 36 },
        "smoker": { "type": "boolean" },
        "income": { "$ref": "https://openrental.dev/schemas/2026-12-01/financials.json#/$defs/income" },
        "employment": { "$ref": "https://openrental.dev/schemas/2026-12-01/employment.json#/$defs/employment" },
        "application_fee": { "type": "object", "ucp_request": "omit" }
      }
    }
  }
}
```

### Inquiry With Lead Details

An Agent that declared both `move` and `example.site-a.leasing.lead` sends an
inquiry with the Renter's move-in date in the official `move` object and the
details only Site A carries in `site_a_lead`.

**Request**

<!-- ucp:example schema=inquiry op=create direction=request extensions=move,example.site-a.leasing.lead -->
```json
{
  "listing": {
    "url": "https://site-a.example/rentals/4417-main-st-2b",
    "id": "cm_88213",
    "unit": "2B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "message": "Is 2B still available from January 1? I have one small cat.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move plans, pet, income and credit score range with the landlord of 4417 Main St #2B so they can answer my question.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "move": { "move_in_date": "2027-01-01" },
  "site_a_lead": {
    "move_in_timeframe": "two_months",
    "lease_length_months": 12,
    "moving_from": {
      "address_locality": "Oakland",
      "address_region": "CA",
      "address_country": "US"
    },
    "reason_for_moving": "Closer to a new job",
    "smoker": false,
    "pets": [{ "type": "cat", "count": 1, "size": "small" }],
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "very_good" },
    "search_preferences": { "bedrooms": 1, "property_types": ["apartment", "condo"] }
  }
}
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=move,example.site-a.leasing.lead -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "example.site-a.leasing.lead": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_3Rz9",
  "status": "sent",
  "listing": {
    "url": "https://site-a.example/rentals/4417-main-st-2b",
    "id": "cm_88213",
    "unit": "2B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "message": "Is 2B still available from January 1? I have one small cat.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move plans, pet, income and credit score range with the landlord of 4417 Main St #2B so they can answer my question.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "move": { "move_in_date": "2027-01-01" },
  "site_a_lead": {
    "move_in_timeframe": "two_months",
    "lease_length_months": 12,
    "moving_from": {
      "address_locality": "Oakland",
      "address_region": "CA",
      "address_country": "US"
    },
    "reason_for_moving": "Closer to a new job",
    "smoker": false,
    "pets": [{ "type": "cat", "count": 1, "size": "small" }],
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "very_good" },
    "search_preferences": { "bedrooms": 1, "property_types": ["apartment", "condo"] }
  },
  "links": [
    { "type": "terms_of_service", "url": "https://site-a.example/terms" },
    { "type": "privacy_policy", "url": "https://site-a.example/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Application Fee Before the Handoff

Site A requires the Renter to pay the application fee and submit the rental
application on Site A. Before Complete it adds a `fee_required` warning, and
`site_a_lead.application_fee` lets the Agent tell the Renter the fee and
whether it is refundable before the Renter approves submission. On Complete it
answers `requires_escalation` with `continue_url`.

**Response**

<!-- ucp:example schema=application_session direction=response extensions=example.site-a.leasing.lead -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "example.site-a.leasing.lead": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "requires_escalation",
  "listing": { "url": "https://site-a.example/rentals/4417-main-st-2b" },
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
  "site_a_lead": {
    "lease_length_months": 12,
    "application_fee": { "amount": 3500, "currency": "USD", "refundable": false }
  },
  "messages": [
    {
      "type": "error",
      "code": "fee_required",
      "content": "Pay the $35 application fee on Site A to submit your application.",
      "severity": "requires_buyer_review"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://site-a.example/terms" },
    { "type": "privacy_policy", "url": "https://site-a.example/privacy" }
  ],
  "continue_url": "https://site-a.example/rental-application/ors_7Kq2",
  "expires_at": "2026-11-17T02:10:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:10:00Z"
}
```

## Example Rentals Renter Profile

`com.example.leasing.renter_profile` is an example of a Provider carrying a
field that only it collects. Example Rentals, a fictional Provider at
`https://www.example.com`, asks renters when they are free to tour; none of the concept
listing sites sends that with a lead, so it stays out of the core and out of the
official extensions. The copy here,
[`com.example.leasing.renter_profile.json`](com.example.leasing.renter_profile.json),
is an illustration. The field is `example_renter_profile`: `com` is the public
suffix and `example` the label inside it.

### Declaration

```json
{
  "com.example.leasing.renter_profile": [
    {
      "version": "2026-12-01",
      "extends": [
        "dev.openrental.leasing.application_session",
        "dev.openrental.leasing.tour_request",
        "dev.openrental.leasing.inquiry"
      ],
      "spec": "https://example.com/openrental/2026-12-01/renter_profile",
      "schema": "https://example.com/openrental/2026-12-01/renter_profile.json"
    }
  ]
}
```

### Renter Profile Fields

| Name | Type | Requirement | Description |
|---|---|---|---|
| `tour_availability` | [Tour Availability](#tour-availability) | Optional | When the Renter is free to tour. |

### Tour Availability

Tour availability is when the Renter is free to tour the unit, so the Landlord
can propose a tour time that fits. Only Example Rentals collects it; listing
sites ask for a tour time instead. `tour_availability` is an open object.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `timezone` | string | Optional | Internet Assigned Numbers Authority (IANA) time zone name for every date and time in `tour_availability`, such as `America/Los_Angeles`. Defaults to the listing's time zone. |
| `weekly` | Array[[Weekly Slot](#weekly-slot)] | Optional | Recurring availability. Maximum 14 entries. |
| `dates` | Array[[Date Slot](#date-slot)] | Optional | Availability on specific dates. Maximum 30 entries. |
| `earliest_date` | string | Optional | The first date the Renter can tour, as an RFC 3339 full-date. |
| `notes` | string | Optional | Availability in the Renter's words. Maximum 500 characters. |
| `stated_at` | string | Optional | When the Renter stated this availability, as an RFC 3339 date-time. |

#### Weekly Slot

| Name | Type | Requirement | Description |
|---|---|---|---|
| `days` | Array[string] | **Required** | Days of the week, at least one, no repeats. **Enum:** `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`. |
| `part` | string | Optional | Part of the day. **Enum:** `morning`, `afternoon`, `evening`, `any`. |
| `from` | string | Optional | Start time, `HH:MM` in 24-hour form. **Pattern:** `^([01][0-9]\|2[0-3]):[0-5][0-9]$`. |
| `to` | string | Optional | End time, `HH:MM` in 24-hour form. Same pattern as `from`. |

#### Date Slot

| Name | Type | Requirement | Description |
|---|---|---|---|
| `date` | string | **Required** | The date, as an RFC 3339 full-date. |
| `part` | string | Optional | Part of the day. **Enum:** `morning`, `afternoon`, `evening`, `any`. |
| `from` | string | Optional | Start time, `HH:MM` in 24-hour form. Same pattern as in Weekly Slot. |
| `to` | string | Optional | End time, `HH:MM` in 24-hour form. Same pattern as in Weekly Slot. |

#### Slots

A slot gives its time in one of two ways, never both: `part` alone, or `from`
and `to` together. A slot with both forms, with only one of `from` and `to`,
or with neither form fails the schema and is an `invalid` message on that
slot. The schema cannot compare times, so the Provider **MUST** also answer a
slot whose `from` is not earlier than `to` with an `invalid` message on that
slot.

`part` is a closed set with fixed hours:

| `part` | Hours |
|---|---|
| `morning` | 08:00–12:00 |
| `afternoon` | 12:00–17:00 |
| `evening` | 17:00–21:00 |
| `any` | Any time the Landlord holds showings. |

All times are wall-clock times in `timezone`, or in the listing's time zone
when `timezone` is absent. They are not converted to Coordinated Universal
Time (UTC), so a weekly slot keeps its meaning across daylight saving changes.

#### Freshness and Tours

Stated availability can go out of date. The Landlord proposes the tour time.

- The Provider **MUST** ignore `dates` entries before the current date in
  `timezone`. It echoes them unchanged.
- The Provider **SHOULD** treat availability whose `stated_at` is more than
  14 days old as a hint only, and confirm times with the Renter on a channel
  `consent.contact` allows.
- Agents **SHOULD** set `stated_at` whenever the Renter states or confirms
  availability, and **SHOULD** copy the Renter's own words into `notes`.
- On a tour request, `tour_availability` is the Renter's availability and
  `slot` is the time the Landlord proposes (see
  [Tour Request](leasing/tour-request/index.md)). The Provider **SHOULD**
  propose a `slot` inside a stated window.

### Tour Request With Availability

The Renter can tour on weekday evenings, on weekend days between 10:00 and
16:00, and on the morning of November 21. The Agent declared `move` and
`com.example.leasing.renter_profile`.

**Request**

<!-- ucp:example schema=tour_request op=create direction=request extensions=move,com.example.leasing.renter_profile -->
```json
{
  "listing": { "url": "https://www.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my details and when I can tour with the landlord of 4417 Main St #2B to arrange a tour, and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "move": { "move_in_date": "2027-01-01" },
  "example_renter_profile": {
    "tour_availability": {
      "timezone": "America/Los_Angeles",
      "weekly": [
        { "days": ["mon", "tue", "wed", "thu", "fri"], "part": "evening" },
        { "days": ["sat", "sun"], "from": "10:00", "to": "16:00" }
      ],
      "dates": [{ "date": "2026-11-21", "part": "morning" }],
      "earliest_date": "2026-11-18",
      "notes": "Weekday evenings after work, weekends anytime",
      "stated_at": "2026-11-16T19:57:40Z"
    }
  }
}
```

**Response**

<!-- ucp:example schema=tour_request direction=response extensions=move,com.example.leasing.renter_profile -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "com.example.leasing.renter_profile": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_3Hn1",
  "status": "requested",
  "permalink_url": "https://www.example.com/tours/ort_3Hn1",
  "listing": { "url": "https://www.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my details and when I can tour with the landlord of 4417 Main St #2B to arrange a tour, and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "move": { "move_in_date": "2027-01-01" },
  "example_renter_profile": {
    "tour_availability": {
      "timezone": "America/Los_Angeles",
      "weekly": [
        { "days": ["mon", "tue", "wed", "thu", "fri"], "part": "evening" },
        { "days": ["sat", "sun"], "from": "10:00", "to": "16:00" }
      ],
      "dates": [{ "date": "2026-11-21", "part": "morning" }],
      "earliest_date": "2026-11-18",
      "notes": "Weekday evenings after work, weekends anytime",
      "stated_at": "2026-11-16T19:57:40Z"
    }
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```
