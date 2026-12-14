# Household Extension

## Overview

The Household extension lets an Agent say, on a rental application, who will
live in the rental unit, who applies with the Renter, and which pets will live
there.

**Key features:**

- An occupant pool with one entry per person, each with a role and an age
  group
- Co-applicants and guarantors the Provider can invite by name and email
- An occupant count when the Renter gives only a number
- Pets by type, count and size; an empty list means no pets

**Dependencies:**

- [Application Session Capability](../application-session/index.md)

## Discovery

Providers advertise Household support in their profile:

```json
{
  "dev.openrental.leasing.household": [
    {
      "version": "2026-12-01",
      "extends": "dev.openrental.leasing.application_session",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/household/",
      "schema": "https://openrental.dev/schemas/2026-12-01/household.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions gain three top-level
fields.

### Application Session Fields

| Name | Type | Requirement | Description |
|---|---|---|---|
| `occupants` | Array[[Occupant](#occupant)] | Optional | Everyone who will live in the unit, plus any guarantor, by role and age group. Exactly one entry is the `primary`, the Renter. Maximum 20 entries. |
| `occupant_count` | integer | Optional | Total number of people who will live in the unit, the Renter included. Minimum `1`, maximum `20`. |
| `pets` | Array[[Pet](#pet)] | Optional | Pets that will live in the unit. An empty array means no pets; absent means not stated. Maximum 10 entries. |

### Occupant

`occupants[]` entries are [closed objects](../../reference.md#validation), so no other personal data
can be stored by accident.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `id` | string | **Required** | Agent-generated, opaque identifier, unique within the pool. Carries no personal data. Maximum 64 characters. |
| `role` | string | **Required** | The person's role on the rental application. **Enum:** `primary`, `co_applicant`, `occupant`, `guarantor`. |
| `age_group` | string | **Required** | `adult` is 18 or older; `minor` is under 18. Used only for tenant screening, the lease and occupancy limits. **Enum:** `adult`, `minor`. |
| `first_name` | string | Optional | Only on `co_applicant` and `guarantor`. Maximum 100 characters. |
| `last_name` | string | Optional | Only on `co_applicant` and `guarantor`. Maximum 100 characters. |
| `email` | string | Optional | Only on `co_applicant` and `guarantor`, so the Provider can invite them. **Format:** email. Maximum 254 characters. |

### Pet

`pets[]` entries are open objects.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `type` | string | **Required** | Kind of pet. Open vocabulary; well-known values: `dog`, `cat`, `bird`, `fish`, `small_animal`, `reptile`, `other`. |
| `count` | integer | Optional | Number of pets of this type and size. Minimum `1`, maximum `20`, default `1`. |
| `size` | string | Optional | Size of the pet. Open vocabulary; well-known values: `small`, `medium`, `large`. |
| `description` | string | Optional | Breed or other detail, in the Renter's words. Maximum 300 characters. |

## Occupant Roles

`role` and `age_group` are closed sets. A value outside them is an `invalid`
message.

| Role | Meaning |
|---|---|
| `primary` | The Renter. Contact details travel in `renter`, never on the occupant entry. |
| `co_applicant` | An adult who applies with the Renter and signs the lease. |
| `occupant` | A person who will live in the unit and does not sign the lease. |
| `guarantor` | An adult, also called a co-signer, who guarantees the lease and does not live in the unit. |

The schema cannot express the following rules. Providers **MUST** answer a
violation of any of them with an `invalid` message whose `path` names the
entry, member or field:

- When `occupants` is sent, it **MUST** contain exactly one `primary` entry:
  the Renter.
- `first_name`, `last_name` and `email` **MUST** appear only on `co_applicant`
  and `guarantor` entries.
- A `co_applicant` or `guarantor` entry **MUST** have `age_group: "adult"`.
- When `occupant_count` and `occupants` are both present, `occupant_count`
  **MUST** equal the number of occupants, that is the `occupants` entries
  other than `guarantor` entries. Because the pool includes the Renter, the
  count includes the Renter too.
- Occupant `id` values **MUST** be unique within the pool.

An Agent **MAY** send `occupant_count` without `occupants` when the Renter has
given only a count. An Agent that knows there are no pets sends `pets: []`; it
omits `pets` when the Renter has not said. Occupant `id` values **SHOULD**
stay the same across updates. This lets the Provider keep track of invitations
it has sent.

`pets[].type` and `pets[].size` are open vocabularies. Consumers **MUST**
tolerate values they do not recognize.

## Inquiries and Tour Requests

The extension extends application sessions only. Listing sites do not share
household data on inquiry and tour leads: only Site A sends pets with them, and
none sends an occupant count. A Provider that collects household details
before an application defines them in its own extension, as Site A's
[`example.site-a.leasing.lead`](../../provider-extensions.md#site-a-lead-details)
example does for pets.

An `occupants`, `occupant_count` or `pets` field on an inquiry or tour request is not part of any active extension. The Provider drops it,
stores nothing, and answers with an `info` message `field_ignored`.

## Fair Housing

Many landlords ask how many people will live in a unit, to apply occupancy
limits. On a rental application the extension carries that count, the co-applicants and guarantors, and the
people who will live in the unit. It carries no other personal data.

Familial status is a protected class under the United States Fair Housing
Act and many local laws. A count of occupants supports occupancy limits, so the
protocol never asks about familial status, and `age_group` exists only on
application sessions, where adults are screened and sign the lease.

- The schema has no field for relationship, exact age, date of birth, sex,
  race, color, religion, national origin, disability, or any other protected
  class. Agents **MUST NOT** place such information in `description` or any
  other free-text field.
- Providers **MUST NOT** use an occupant's `age_group` for anything except
  tenant screening, the lease and occupancy limits.
- Providers **MUST NOT** ask about or use familial status, relationships, ages
  or pregnancy. Occupancy limits apply to the number of occupants.
- Housing for older persons that must verify residents' ages does so on its
  own site, after the `continue_url` handoff, and not through the protocol.
- Assistance animals (service animals and support animals) are not pets under
  the Fair Housing Act, so pet rules, pet deposits and pet rent do not apply
  to them. Agents **SHOULD NOT** list an assistance animal in `pets`. The
  Renter raises a reasonable accommodation with the Landlord directly.

## Operations

The extension adds no operations. Its fields travel on Create and Update
Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session replaces `occupants` and
  `pets` as whole arrays. Omitting a field clears it.

**Response behavior:**

- Providers echo the stored fields on every response for the session.
- Rule violations are `invalid` messages whose `path` names the entry or field,
  such as `$.occupants[1].email` or `$.occupant_count`.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** describe each person only by role and age group, plus name and
  email for a `co_applicant` or `guarantor`.
- **SHOULD** send a co-applicant's or guarantor's name and email only when the
  Renter has that person's agreement to be contacted.

### Provider

- **MAY** invite a `co_applicant` or `guarantor` at the email given, to
  complete their part on the Provider's site.
- **MUST NOT** try to contact a person listed with the `occupant` role. The
  entry carries no contact data.
- **MUST NOT** use `age_group` for anything except tenant screening, the lease
  and occupancy limits.

## Examples

### Session With Co-Applicant and Pet

The Renter applies with a co-applicant who will also sign the lease, a minor
occupant, and one cat. The count matches the three people in the pool.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=household -->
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
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    {
      "id": "occ_2",
      "role": "co_applicant",
      "age_group": "adult",
      "first_name": "Sam",
      "last_name": "Lee",
      "email": "sam.lee@example.com"
    },
    { "id": "occ_3", "role": "occupant", "age_group": "minor" }
  ],
  "occupant_count": 3,
  "pets": [{ "type": "cat", "count": 1, "size": "small" }]
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=household -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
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
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    {
      "id": "occ_2",
      "role": "co_applicant",
      "age_group": "adult",
      "first_name": "Sam",
      "last_name": "Lee",
      "email": "sam.lee@example.com"
    },
    { "id": "occ_3", "role": "occupant", "age_group": "minor" }
  ],
  "occupant_count": 3,
  "pets": [{ "type": "cat", "count": 1, "size": "small" }],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Name on an Occupant

The Agent puts a name on an `occupant` entry. The Provider stores the session,
sets it to `incomplete`, and returns an `invalid` message on that member.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=household -->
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
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_3", "role": "occupant", "age_group": "adult", "first_name": "Jo" }
  ],
  "pets": []
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=household -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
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
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_3", "role": "occupant", "age_group": "adult", "first_name": "Jo" }
  ],
  "pets": [],
  "messages": [
    {
      "type": "error",
      "code": "invalid",
      "path": "$.occupants[1].first_name",
      "content": "Names are accepted only on co_applicant and guarantor entries.",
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

### Only an Occupant Count

The Renter has said only that two people will live in the unit and that there
are no pets. The Agent sends the count and an empty pet list without an
occupant pool.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=household -->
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
  "occupant_count": 2,
  "pets": []
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=household -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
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
  "occupant_count": 2,
  "pets": [],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:10:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:10:00Z"
}
```
