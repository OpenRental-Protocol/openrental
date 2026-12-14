# Tour Request Capability

- **Capability Name:** `dev.openrental.leasing.tour_request`

## Overview

A **tour request** asks to tour a rental unit. The Agent sends it for the Renter
and follows it until the tour is confirmed, canceled or has happened. A tour
request carries the core fields that listing-site leads share and, where
the Provider activates [Move](../extensions/move.md) for tours, the Renter's
move-in date. Prequalification data that only some listing sites collect, such
as pets or income, travels in a
[provider extension](../../provider-extensions.md).

The Agent cannot confirm, move or cancel a tour through the protocol; the
Renter does that on the Provider's tour page or through its other channels, and
the Agent learns the outcome from events. A tour does not become an application
by itself. To apply, the Agent creates a new
[Application Session](../application-session/index.md) with the Renter's fresh
consent, which the tour can prefill.

### Flow Overview

```mermaid
sequenceDiagram
    participant R as Renter
    participant A as Agent
    participant P as Provider
    participant L as Landlord
    R->>A: Approves the request and the consent statement
    A->>P: Create Tour Request
    P-->>A: Tour request (requested, or confirmed with Tour Booking)
    L->>P: Proposes a time
    P->>A: Tour request event (proposed, slot, permalink_url)
    R->>P: Confirms on the tour page
    P->>A: Tour request event (confirmed)
    P->>A: Tour request event (completed)
```

1. The Agent shows the Renter the request, the data it will send and the consent
   statement, and records the Renter's approval.
2. The Agent creates the tour request. The Provider accepts it and returns it as
   `requested`, or as `confirmed` when [Tour Booking](../extensions/tour-booking.md) is
   active and the Provider books a slot at once.
3. The Landlord proposes a time. The Provider sends an event with `slot` and
   `permalink_url`.
4. The Renter confirms, moves or cancels the tour on the tour page at
   `permalink_url`. Each change arrives as an event with the full tour request.
5. To apply afterwards, the Agent creates an application session with
   `tour_request_id`.

### Scheduling

**Scheduling** is the Provider's responsibility. The Provider proposes a slot and
the Renter confirms it. The core carries no tour availability, because listing sites do not
share it on their leads. [Tour Booking](../extensions/tour-booking.md) is the
one official exception.

- The Landlord proposes a time through the Provider, which returns it in `slot`.
  The Renter confirms, moves or cancels it on the
  [tour page](#tour-page) or through the Provider's other channels.
- A Provider that collects the Renter's availability **MAY** accept it through
  its own provider extension. For example, the fictional Provider Example Rentals
  defines the extension `com.example.leasing.renter_profile`, which carries it as
  `example_renter_profile.tour_availability` (see
  [Provider Extensions](../../provider-extensions.md)).
- Availability sent through a provider extension is a hint for the Landlord.
  The Provider still proposes the slot, and the Renter still confirms it.
- With the [Tour Booking](../extensions/tour-booking.md) extension, the Agent
  sends time windows the Renter approved, and sending them is the Renter's
  permission to book inside them. The Provider can then return the tour
  request already `confirmed`. The Agent still never confirms a tour itself.

### Tour Page

The **tour page** is the Provider's page where the Renter confirms, moves or
cancels the tour. `permalink_url` links to it.

- Providers **MUST** return `permalink_url` while `status` is `requested`,
  `proposed` or `confirmed`, and **MAY** return it in every other status. A
  tour booked at once through [Tour Booking](../extensions/tour-booking.md)
  never passes `proposed`, and the Renter still needs the page to move or
  cancel it.
- `permalink_url` **MUST** be an absolute `https` URL on the Provider's site.
- Agents **MUST** give `permalink_url` only to the Renter, and **MUST NOT** open
  it on the Renter's behalf to act there. The page acts for the Renter
  without a sign-in, so only the Renter may hold the link.

### Consent

Every tour request carries `consent`: the Renter's approval to share its data
with this one listing, and the contact channels the Provider may use. The rules
are in [Consent](../../index.md#consent). A tour request's consent never covers
an application, so an application session created from a tour request carries
its own `consent`.

The Landlord needs a way to reach the Renter about the tour, so every create
carries a `renter` with `first_name` and a contact the consent allows, as
[Renter Contact](../../index.md#renter-contact) requires.

### Client Reference

**`client_reference`** is the Agent's own reference for the request. The
Provider echoes it back on the tour request, as
[Client Reference](../../reference.md#client-reference) describes.

### Tours and Applications

**`application_id`** links a tour request to an application of the same Agent at
the same Provider, for the same listing.

- An Agent **MAY** send `application_id` when it asks for a tour for one of its
  own applications. The Provider **MUST** check that the application was created
  by this Agent for the same listing; otherwise it refuses the create with an
  `invalid` message on `$.application_id`.
- A Provider **MAY** create a tour request itself when the Landlord schedules a
  showing with an applicant. It sends an event with a new tour request `id` and
  the `application_id`.
- A Provider **MUST NOT** create a tour request for an applicant unless
  `dev.openrental.leasing.tour_request` is active for that Agent. This ensures
  the Agent has a `webhook_url` for the event.
- A tour request the Provider creates carries the `renter` and `consent` of the
  application session named by the application's `application_session_id`.
  The Renter approved that consent for this listing, and no new data is
  shared.
- An Agent **MUST** accept a tour request it never created only when its
  `application_id` names one of the Agent's own applications at that Provider,
  and **MUST** answer its event with `404` otherwise.

In the other direction, an Agent starts an application from a tour by creating an
application session with `tour_request_id`; the Provider prefills the session from
the tour, as described in
[Prefill From a Tour Request](../application-session/index.md#prefill-from-a-tour-request).

### Validation

A tour request is validated as [Validation](../../index.md#validation)
describes: unknown top-level fields are dropped with `field_ignored`, and an
unknown field inside a [closed object](../../reference.md#validation) is refused
with `400 invalid_request`, so nothing is stored. What is specific to tour
requests:

- A create with a `missing` or `invalid` required field, an `invalid`
  `application_id`, or a `renter` the Landlord cannot reach (see
  [Consent](#consent)) is refused with an error response, and nothing reaches
  the Landlord. The Agent fixes the field and creates the tour request again
  with a new idempotency key.
- A wrong value in another optional field is dropped, not stored, and reported
  with an `invalid` `warning` on its path; the tour request is still created.
  The Agent **MUST NOT** create the tour request again because of that
  warning, since the Provider already accepted the request.

### Screening

A Provider **MAY** screen a tour request before it passes it on. When it will
not pass the request on, for example because it looks like spam, its contact
cannot be verified or the Provider's own policy excludes it, it refuses the
create with an `unrecoverable` `request_refused` error and a `continue_url` to
the listing page, as for `listing_unavailable`, and nothing is stored. A
Provider refuses only at create: once it returns the tour request, it delivers
it to the Landlord.

### Status Lifecycle

The Landlord and the Renter drive a tour through the Provider. Create Tour Request
returns `requested`, or `confirmed` when Tour Booking is active and the Provider
books a slot inside the Renter's windows at once. A tour request the Provider
creates for an applicant starts as `proposed` or `confirmed`. `slot` is present
once the Landlord has proposed a time; `canceled_by` is present once
`canceled`. `canceled` and `completed` are final.

```mermaid
stateDiagram-v2
    [*] --> requested: Agent creates
    [*] --> proposed: Provider creates
    [*] --> confirmed: Provider creates, or Agent creates and Provider books (Tour Booking)
    requested --> proposed: Landlord proposes a time
    requested --> confirmed: booked within windows (Tour Booking)
    proposed --> proposed: new slot
    proposed --> confirmed: Renter confirms
    confirmed --> proposed: tour rescheduled
    confirmed --> completed: tour happened
    requested --> canceled
    proposed --> canceled
    confirmed --> canceled
    completed --> [*]
    canceled --> [*]
```

### Status Values

- **`requested`**: The Provider accepted the request and will deliver it to the
  Landlord, who has not proposed a time yet. The Agent waits for events.
- **`proposed`**: The Landlord proposed the time in `slot`. The Agent tells the
  Renter, who confirms or declines on the tour page at `permalink_url`.
- **`confirmed`**: The tour is booked for `slot`. The Agent can remind the Renter.
- **`canceled`**: The tour will not happen. `canceled_by` says whether the
  `renter` or the `landlord` canceled it. Final.
- **`completed`**: The slot has ended and the tour is over. Final. The Agent
  **MAY** offer to start an application from it.

### Tour Endings

A tour request ends as `canceled` or `completed`. Only the Provider sets these
statuses. The Agent reads them.

- Providers **MUST** cancel an open tour request (`requested`, `proposed` or
  `confirmed`) when the listing becomes unavailable, with `canceled_by` set to
  `landlord` and an `unrecoverable` `listing_unavailable` message, and send an
  event.
- Providers **MAY** cancel a `requested` tour request the Landlord never
  answers, with `canceled_by` set to `landlord`.
- Providers **MAY** set `completed` once the slot has ended.
- Agents **SHOULD** get tour requests in `requested`, `proposed` or `confirmed`
  about once a day as a safety net for missed events, and **MAY** stop once a
  tour request is `canceled` or `completed`.

### Error Handling

The `messages[]` array carries errors, warnings and informational messages about
the tour request. `ucp.status` is `success` when the response carries the tour
request and `error` when it carries only error information. The `severity` field
prescribes the Agent's next step:

| Severity | Meaning | Agent Action |
| :--- | :--- | :--- |
| `recoverable` | The Agent can resolve the condition in band. | Fix the inputs and create the tour request again. |
| `unrecoverable` | No tour request exists or can be created. | Stop, or hand off through `continue_url` when present. |

A tour request has no handoff status, so Providers **MUST NOT** use the
`requires_buyer_input` or `requires_buyer_review` severities on it.

#### Standard Errors

| Code | Severity | Description |
| :--- | :--- | :--- |
| `missing` | `recoverable` | A required field is absent. On create, the tour request is refused. |
| `invalid` | `recoverable` | A field the create needs has a wrong value, such as an `application_id` that is not this Agent's. The tour request is refused. |
| `listing_unavailable` | `unrecoverable` | The listing is unknown, unpublished, already rented, or not open to tours through the protocol. On an existing tour request, it comes with `status` `canceled`: the listing became unavailable. |
| `request_refused` | `unrecoverable` | The Provider will not pass this tour request on to the Landlord (see [Screening](#screening)). The tour request is refused. |
| `not_found` | `unrecoverable` | The tour request does not exist or belongs to another Agent. |
| `capabilities_incompatible` | `unrecoverable` | A conversation entry was sent while Conversation is not active on tour requests. |

The `warning` code `invalid` reports a wrong optional value that was dropped.
Adding a conversation entry to a `canceled` or `completed` tour request is refused
with the transport error `invalid_state` (OpenRental addition). See the
[Reference](../../reference.md) page for every message and transport error code.

A refused create returns an [error response](../../reference.md#error-response)
with `ucp.status: "error"` and no tour request. For example, a listing that no
longer takes tours, with a link to its page:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": { "version": "2026-08-25", "status": "error" },
  "messages": [
    {
      "type": "error",
      "code": "listing_unavailable",
      "path": "$.listing.url",
      "content": "This unit is no longer available for tours.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://www.example.com/listings/4127-elm-st-unit-4b"
}
```

## Events

The Provider pushes tour request updates to the Agent by webhook. The body is the
full tour request with its `ucp` envelope, a current-state snapshot. Providers
**MUST** send an event when they create a tour request for an applicant, on every
status change, on every change of `slot`, and, when the Conversation extension is
active, on every Landlord conversation entry.

| Event | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| Tour Request Event Webhook | `POST` | Agent-provided `webhook_url` | The Provider sends the current tour request to the Agent. |

Each event carries the headers in
[Webhook Headers](../../signatures.md#webhook-headers) and is signed, verified,
deduplicated and acknowledged as [Webhooks](../../signatures.md#webhooks)
requires. A tour request the Provider created is accepted only when its
`application_id` names one of the Agent's applications at that Provider; the
Agent answers `404` otherwise.

### Webhook URL Configuration

The Agent provides its webhook URL in the `config` of its
`dev.openrental.leasing.tour_request` capability entry, in the Agent profile it
advertises in the `UCP-Agent` header.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `webhook_url` | string (URI) | **Required** | URL where the Provider sends this capability's events. |

For example, the capability entry in an Agent profile:

```json
{
  "dev.openrental.leasing.tour_request": [
    {
      "version": "2026-12-01",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/tour-request",
      "schema": "https://openrental.dev/schemas/2026-12-01/tour_request.json",
      "config": { "webhook_url": "https://agent.example/openrental/webhooks/tours" }
    }
  ]
}
```

### Example

The Renter confirmed the proposed time through the Provider. The Provider sends
the full tour request:

<!-- ucp:example schema=tour_request direction=response extensions=move -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD7R5H6W",
  "status": "confirmed",
  "permalink_url": "https://www.example.com/tours/ort_01JD7R5H6W",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my details with this listing to book a tour.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0044"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "slot": {
    "start": "2026-11-19T18:00:00-08:00",
    "end": "2026-11-19T18:30:00-08:00"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-17T21:00:00Z"
}
```

A tour request the Provider created when the Landlord offered a showing to an
applicant carries a new `id` and the `application_id`. Its `renter` and
`consent` come from the application session that created the application:

<!-- ucp:example schema=tour_request direction=response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JDA2K7QF",
  "status": "proposed",
  "permalink_url": "https://www.example.com/tours/ort_01JDA2K7QF",
  "application_id": "ora_01JD9X2P5R",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my rental profile with this listing so I can apply.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "slot": {
    "start": "2026-11-20T17:30:00-08:00",
    "end": "2026-11-20T18:00:00-08:00"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-18T16:05:00Z",
  "updated_at": "2026-11-18T16:05:00Z"
}
```

Webhooks are signed by the Provider and verified by the Agent as
[Webhook Verification](../../signatures.md#webhook-verification) requires. The Agent
confirms the tour request is one it created at this Provider, or one whose
`application_id` names its own application there, before accepting the event.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** obtain the Renter's approval of the request, the data sent with it and
  the consent statement before Create Tour Request.
- **MUST NOT** confirm, move or cancel a tour for the Renter; it directs the
  Renter to the tour page at `permalink_url` instead.
- **MUST NOT** treat a tour request as an application.

### Provider

- **MUST** return `slot` in every response once a time has been proposed, as
  RFC 3339 date-times with a time zone offset, such as `-08:00`.
- **MUST** return `canceled_by` when `status` is `canceled`.
- **MUST** deliver a tour request to the Landlord once it returns it, and
  **MUST NOT** refuse it afterwards.

## Capability Schema Definition

The Tour Request resource. A field marked **Extension** is added by that official
extension and is present only when the extension is active on tour requests.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `ucp` | [Response envelope](../../reference.md#response-envelope) | **Required**; omit in requests | Protocol version, status and the capabilities active on this tour request. |
| `id` | string | **Required**; omit in requests | Tour request ID, assigned by the Provider. |
| `status` | string | **Required**; omit in requests | **Enum:** `requested`, `proposed`, `confirmed`, `canceled`, `completed`. |
| `permalink_url` | string (URI) | Response only | The [tour page](#tour-page), where the Renter confirms, moves or cancels the tour. **Required** while `status` is `requested`, `proposed` or `confirmed`. |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing to tour. |
| `renter` | [Renter](../../reference.md#renter) | **Required** | The Renter asking for the tour, with `first_name` and a contact the consent allows. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval to share this data with this listing. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference, echoed back. |
| `application_id` | string | Optional | An application of this Agent at this Provider, for the same listing. Sent on create only; set by the Provider on tour requests it creates. |
| `message` | string | Optional | A note from the Renter to the Landlord, 1 to 2000 characters. Sent on create only. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals for relevance and localization. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data observed by the Agent, for abuse prevention. |
| `slot` | [Slot](#slot) | Response only | The proposed or confirmed time. Present once a time has been proposed. |
| `canceled_by` | string | Response only | Who canceled the tour. **Enum:** `renter`, `landlord`. |
| `messages` | Array[[Message](../../reference.md#message)] | Response only | Errors, warnings and information about the tour request. |
| `links` | Array[[Link](../../reference.md#link)] | **Required**; omit in requests | Includes `terms_of_service` and `privacy_policy`. |
| `created_at` | string (date-time) | **Required**; omit in requests | When the tour request was created. |
| `updated_at` | string (date-time) | **Required**; omit in requests | When the tour request last changed. |
| `move` | [Move](../extensions/move.md#move) | Optional | **Extension:** [Move](../extensions/move.md). The Renter's desired move-in date. |
| `conversation` | [Conversation](../extensions/conversation.md#conversation) | Response only | **Extension:** [Conversation](../extensions/conversation.md). Entries between the Landlord and the Renter, oldest first. The create's `message`, when sent, is the first entry; otherwise a tour request starts with none. |

Household, Financials and the other application data extend only
[Application Sessions](../application-session/index.md). Providers **MAY** add
their own fields through [provider extensions](../../provider-extensions.md),
such as `site_a_lead` from Site A's example extension `example.site-a.leasing.lead`
or `example_renter_profile` from Example Rentals' example extension
`com.example.leasing.renter_profile`.

## Operations

The Tour Request capability defines the following logical operations.

| Operation | Description |
| :--- | :--- |
| **Create Tour Request** | Asks to tour the unit. |
| **Get Tour Request** | Returns the current state of a tour request. |
| **Add Conversation Entry** | Adds a Renter entry to the conversation. Requires the [Conversation](../extensions/conversation.md) extension. |

Create Tour Request and Add Conversation Entry carry an idempotency key. A retry
with the same key and the same body returns the stored response; the same key
with a different body is refused. See the [REST Binding](../../rest.md) for
headers and status codes.

### Create Tour Request

The Agent calls Create Tour Request once the Renter has approved the request and
the consent statement. The Provider validates and screens the request, returns
the tour request as `requested`, and passes it to the Landlord. With
[Tour Booking](../extensions/tour-booking.md) active, it returns it as
`confirmed` when it books a slot inside the Renter's windows at once. With
[Conversation](../extensions/conversation.md) active, the create's `message`
becomes the first Renter entry of `conversation.entries`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval. |
| `renter` | [Renter](../../reference.md#renter) | **Required** | The Renter asking for the tour, with `first_name` and a contact the consent allows. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference. |
| `application_id` | string | Optional | One of this Agent's applications at this Provider, for the same listing. |
| `message` | string | Optional | A note from the Renter to the Landlord, 1 to 2000 characters. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data. |
| Extension fields | | Optional | Fields of every extension active on tour requests. |

**Output:** the Tour Request. When the Provider refuses the create, an error
response and no tour request.

For example, a tour request with the Renter's move-in date:

<!-- ucp:example schema=tour_request op=create direction=request extensions=move -->
```json
{
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my details with this listing to book a tour.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0044"
  },
  "move": {
    "move_in_date": "2027-01-15"
  }
}
```

The Provider passes the request to the Landlord:

<!-- ucp:example schema=tour_request direction=response extensions=move -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD7R5H6W",
  "status": "requested",
  "permalink_url": "https://www.example.com/tours/ort_01JD7R5H6W",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my details with this listing to book a tour.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0044"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

The Landlord then proposes a time, which arrives as an event with `slot`. At
Example Rentals, a fictional Provider that publishes the example extension
`com.example.leasing.renter_profile`, and with the Agent declaring it too, the
create can also carry the Renter's availability as a hint for the Landlord:

<!-- ucp:example schema=tour_request op=create direction=request extensions=move,com.example.leasing.renter_profile -->
```json
{
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b-3b"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my details and availability with this listing to book a tour.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0046"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "example_renter_profile": {
    "tour_availability": {
      "timezone": "America/Los_Angeles",
      "weekly": [
        { "days": ["mon", "tue", "wed", "thu", "fri"], "part": "evening" },
        { "days": ["sat", "sun"], "from": "10:00", "to": "16:00" }
      ],
      "earliest_date": "2026-11-18",
      "notes": "Weekday evenings after work, weekends anytime.",
      "stated_at": "2026-11-16T19:57:40Z"
    }
  }
}
```

### Get Tour Request

Returns the current-state snapshot of a tour request. Only the Agent that created
it, or whose application it names, can read it; for any other Agent, and for an
unknown ID, the Provider returns an error response with `not_found`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The tour request ID. |

**Output:** the Tour Request.

### Add Conversation Entry

Adds a Renter entry to the tour request's conversation, for example a question
about parking at the tour. It exists only when the
[Conversation](../extensions/conversation.md) extension is active on tour
requests; otherwise the Provider returns an error response with
`capabilities_incompatible`. The body carries only
`content`, plain text the Renter approved. A `canceled` or `completed` tour
request is refused with `invalid_state`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The tour request ID. |
| `content` | string | **Required** | The entry text. 1 to 2000 characters, plain text. |

**Output:** the Tour Request, with the new entry last in
`conversation.entries`.

<!-- ucp:example schema=conversation_entry_request -->
```json
{
  "content": "Is there street parking near the building?"
}
```

## Transport Bindings

The abstract operations above are bound to transport protocols as defined below:

- [Tour Request REST Binding](rest.md): the RESTful API mapping of these
  operations, with examples. The rules every capability shares, such as
  headers, status codes and signing, are on the service-level [REST
  Binding](../../rest.md) page.

## Entities

Listing, Renter, Consent and Client Reference, and the types Message, Link,
Context and Signals, are defined on the [Reference](../../reference.md)
page. Extension types are defined on each extension's page.

### Slot

The proposed or confirmed time of a tour.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `start` | string (date-time) | **Required** | When the tour starts. RFC 3339 date-time with a time zone offset. |
| `end` | string (date-time) | **Required** | When the tour ends. RFC 3339 date-time with a time zone offset. |
