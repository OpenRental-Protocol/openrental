# Move Extension

## Overview

The Move extension lets an Agent tell a Provider when the Renter wants to move
in, so the Landlord can compare it with the date the unit is available.

**Key features:**

- The Renter's desired move-in date, on every resource type
- A single optional field, `move_in_date`

**Dependencies:**

- [Application Session Capability](../application-session/index.md)
- [Tour Request Capability](../tour-request/index.md)
- [Inquiry Capability](../inquiry/index.md)

## Discovery

Providers advertise Move support in their profile. The extension extends all
three parents, so it is active on each of them that is active:

```json
{
  "dev.openrental.leasing.move": [
    {
      "version": "2026-12-01",
      "extends": [
        "dev.openrental.leasing.application_session",
        "dev.openrental.leasing.tour_request",
        "dev.openrental.leasing.inquiry"
      ],
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
      "schema": "https://openrental.dev/schemas/2026-12-01/move.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions, tour requests and
inquiries gain a top-level `move` object.

### Move

`move` is a [closed object](../../reference.md#validation).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `move_in_date` | string | Optional | The date the Renter wants to move in, as an RFC 3339 full-date (`YYYY-MM-DD`). |

## Move-In Date

`move_in_date` is what the Renter wants. It is not a commitment.

- Agents **SHOULD** send `move_in_date` only when the Renter names a date or
  agrees to one the Agent proposes.
- Providers **MUST** answer a `move_in_date` earlier than the current date in
  the listing's time zone with an `invalid` message on `$.move.move_in_date`.
  The schema cannot express this rule.
- Providers **MUST NOT** refuse a request only because `move_in_date` differs
  from the listing's availability date. This keeps the decision with the
  Landlord.

## Fields Outside This Extension

Listing sites collect other move details, but only one site collects each of
them. Under the
[layering rule](../../provider-extensions.md#core-official-and-provider-extensions),
those details belong in the collecting Provider's own extension:

- A coarse move-in timeframe, the lease term the Renter wants, the area the
  Renter is moving from and the reason for the move are Site A lead fields.
  The [Site A example](../../provider-extensions.md#site-a-lead-details)
  carries them in `site_a_lead`.
- The lease terms the Landlord offers are part of the listing, not of the
  request.

## Operations

The extension adds no operations. `move` travels on Create Inquiry, Create
Tour Request, and Create and Update Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session that omits `move` clears
  the stored value, as for every field of a session.
- **Optional**: `move_in_date` is optional. An empty object is valid and
  states nothing.

**Response behavior:**

- Providers echo the stored `move` object on every response for the resource.
- Validation failures are `invalid` messages with a `path` under `$.move`. On
  an inquiry or tour request, which cannot be updated, the Provider drops the
  wrong value, still sends the request, and reports it with an `invalid`
  `warning`.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST NOT** guess a `move_in_date` the Renter did not state. An Agent that
  knows only a rough timeframe leaves the field out, or sends the timeframe in
  a Provider's own extension that carries one.

### Provider

- **SHOULD** show `move_in_date` to the Landlord next to the listing's own
  availability date.

## Examples

### Session With a Move-In Date

The Agent creates an application session for a Renter who wants to move in on
January 1.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=move -->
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
  "move": { "move_in_date": "2027-01-01" }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=move -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }]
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
  "move": { "move_in_date": "2027-01-01" },
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Inquiry With a Past Move-In Date

The Renter asks about the unit and gives a move-in date that has already
passed. `move` is optional, so the Provider sends the inquiry without the
date and reports it with an `invalid` warning.

**Request**

<!-- ucp:example schema=inquiry op=create direction=request extensions=move -->
```json
{
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "message": "Is 2B still available, and is street parking easy to find?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4417 Main St #2B so they can answer my question.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "move": { "move_in_date": "2026-11-01" }
}
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=move -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_5Pd8",
  "status": "sent",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "message": "Is 2B still available, and is street parking easy to find?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4417 Main St #2B so they can answer my question.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "messages": [
    {
      "type": "warning",
      "code": "invalid",
      "path": "$.move.move_in_date",
      "content": "The move-in date is in the past and was not sent to the landlord."
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```
