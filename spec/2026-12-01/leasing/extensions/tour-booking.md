# Tour Booking Extension

## Overview

The Tour Booking extension lets the Renter approve time windows once, so the
Provider can book a tour inside them without asking the Renter again. Without
it, a tour is booked only after the Renter confirms a time the Landlord
proposes. It is the one official extension that carries tour availability (see
[Scheduling](../tour-request/index.md#scheduling)).

**Key features:**

- The Renter's windows, as exact date-time ranges
- Sending the windows is the Renter's permission to book any slot inside them
- A tour that is `confirmed` in the create response when a slot fits

**Dependencies:**

- [Tour Request Capability](../tour-request/index.md)

## Discovery

Providers advertise Tour Booking support in their profile. The extension
extends tour requests only:

```json
{
  "dev.openrental.leasing.tour_booking": [
    {
      "version": "2026-12-01",
      "extends": ["dev.openrental.leasing.tour_request"],
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/tour-booking/",
      "schema": "https://openrental.dev/schemas/2026-12-01/tour_booking.json"
    }
  ]
}
```

## Schema

When this extension is active, tour requests gain a top-level `tour_booking`
object. The Agent sends it on Create Tour Request; the Provider echoes it on
every response and event for the tour request.

### Tour Booking

`tour_booking` is a [closed object](../../reference.md#validation).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `windows` | Array[[Window](#window)] | **Required** | When the Renter can tour. Minimum 1, maximum 20 entries. |

### Window

A window is a closed object.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `start` | string | **Required** | Start of the window, as an RFC 3339 date-time with a time zone offset. |
| `end` | string | **Required** | End of the window, as an RFC 3339 date-time with a time zone offset. |

A window is an exact start and end instant. It is not a wall-clock time or a
weekly rule. The Agent converts the Renter's words, such as "weekday evenings",
into concrete dates before it sends them. This avoids ambiguity across time
zones and daylight saving changes and limits the Renter's permission in time.

## Windows

The schema cannot compare times, so the Provider checks the rest:

- Every window **MUST** end after it starts and **MUST** start within 30 days
  of the create. The Provider answers a window that breaks either rule with an
  `invalid` `warning` on its path, such as `$.tour_booking.windows[1]`, drops
  it, and still creates the tour request. If no window remains, the Provider
  drops `tour_booking` with that message.
- A window whose `end` has passed is not invalid. The Provider **MUST** ignore
  it for booking and echo it unchanged, with no message.
- A window that has started but not ended is valid. A booked slot **MUST**
  start after the moment of booking.

## Booking

- Sending `tour_booking` is the Renter's permission for the Provider to book a
  slot inside any window without asking the Renter again. The Agent **MUST
  NOT** send `tour_booking` unless the Renter approved the windows and that
  permission.
- The Provider **MAY** book a slot that lies entirely inside one window. It
  returns the tour request `confirmed` with that `slot`: in the create
  response when it can decide at once, otherwise in a tour request event.
- The Provider **MUST NOT** book a slot outside every window.
- When no slot fits, the tour request proceeds as in core: the Landlord
  proposes a `slot` and the Renter confirms it on the
  [tour page](../tour-request/index.md#tour-page). The Provider **SHOULD**
  propose a slot inside a window.
- The permission covers the first booking only. When the Landlord later moves
  a booked tour, the tour request returns to `proposed` and the Renter
  confirms again on the tour page.
- The Agent still never confirms, reschedules or cancels a tour itself (see
  [Tour Request](../tour-request/index.md)). The Renter's approval of the
  windows is what books the tour.

While this extension is active, a tour request can move from `requested` to
`confirmed` when the Provider books within the windows, and a create response
can already be `confirmed`.

## Operations

The extension adds no operations. `tour_booking` travels on Create Tour
Request and is response-only afterwards.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** show the Renter the windows, and tell the Renter that the Provider
  may book any time inside them, before it sends them.
- **MUST** tell the Renter the booked time as soon as the tour request is
  `confirmed`.

### Provider

- **SHOULD** book in the create response when its calendar allows, so the
  Renter learns the time at once.

## Examples

### Create With Windows

The Renter approved three weekday evenings and allowed the Landlord to book
any time inside them, so the Agent sends them as `tour_booking`.

**Request**

<!-- ucp:example schema=tour_request op=create direction=request extensions=tour_booking -->
```json
{
  "listing": { "url": "https://www.example.com/listings/4127-elm-st-unit-4b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-18T20:00:00Z",
    "statement": "Share my details with this listing and let the landlord book a tour at any time I choose.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "tour_booking": {
    "windows": [
      { "start": "2026-11-19T17:00:00-08:00", "end": "2026-11-19T20:00:00-08:00" },
      { "start": "2026-11-20T17:00:00-08:00", "end": "2026-11-20T20:00:00-08:00" },
      { "start": "2026-11-23T17:00:00-08:00", "end": "2026-11-23T20:00:00-08:00" }
    ]
  }
}
```

**Response**

The Landlord is busy until 18:00 on Thursday, so the Provider books 18:00 and
answers `201` with the tour already `confirmed`:

<!-- ucp:example schema=tour_request direction=response extensions=tour_booking -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.tour_booking": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD9K2M4Q",
  "status": "confirmed",
  "permalink_url": "https://www.example.com/tours/ort_01JD9K2M4Q",
  "listing": { "url": "https://www.example.com/listings/4127-elm-st-unit-4b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-18T20:00:00Z",
    "statement": "Share my details with this listing and let the landlord book a tour at any time I choose.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "tour_booking": {
    "windows": [
      { "start": "2026-11-19T17:00:00-08:00", "end": "2026-11-19T20:00:00-08:00" },
      { "start": "2026-11-20T17:00:00-08:00", "end": "2026-11-20T20:00:00-08:00" },
      { "start": "2026-11-23T17:00:00-08:00", "end": "2026-11-23T20:00:00-08:00" }
    ]
  },
  "slot": {
    "start": "2026-11-19T18:00:00-08:00",
    "end": "2026-11-19T18:30:00-08:00"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-18T20:00:01Z",
  "updated_at": "2026-11-18T20:00:01Z"
}
```

### A Window Without an End

`end` is required, so this window fails the schema:

<!-- ucp:example schema=tour_request op=create direction=request extensions=tour_booking expect=invalid -->
```json
{
  "listing": { "url": "https://www.example.com/listings/4127-elm-st-unit-4b" },
  "renter": { "first_name": "Maya", "last_name": "Chen", "email": "maya.chen@example.com" },
  "consent": {
    "granted_at": "2026-11-18T20:00:00Z",
    "statement": "Share my details with this listing and let the landlord book a tour at any time I choose.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "tour_booking": {
    "windows": [{ "start": "2026-11-19T17:00:00-08:00" }]
  }
}
```
