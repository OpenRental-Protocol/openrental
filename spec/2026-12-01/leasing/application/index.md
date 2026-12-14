# Application Capability

- **Capability Name:** `dev.openrental.leasing.application`

## Overview

An **application** is the record a completed
[Application Session](../application-session/index.md) creates: the Renter's
application as the Landlord received it, followed through the Landlord's
decision. The Agent reads it and receives events. The Provider sets every
status.

The Agent can withdraw an application for the Renter and, when the
[Conversation](../extensions/conversation.md) extension is active, exchange
conversation entries with the Landlord about it. Everything else about an
application, including tenant screening and signing the lease, happens on the
Provider's site at `permalink_url`.

### Flow Overview

```mermaid
sequenceDiagram
    participant R as Renter
    participant A as Agent
    participant P as Provider
    participant L as Landlord
    A->>P: Complete Application Session
    P-->>A: Session (completed, application)
    P->>A: Application event (submitted)
    L->>P: Reviews the application
    P->>A: Application event (under_review)
    L->>P: Decides
    P->>A: Application event (approved)
    A->>R: Shares the decision
```

1. The Agent completes a session; the response names the application.
2. The Provider sends an event with the full application when it is created, on
   every status change, and on every Landlord conversation entry.
3. The Agent tells the Renter about each change and uses Get Application to
   reconcile while the application is `submitted` or `under_review`.
4. When the Renter no longer wants to rent the unit, the Agent withdraws the
   application.

### Current-State Snapshot

The application is a **current-state snapshot**: the authoritative latest state
at the time of retrieval or delivery. Providers **MUST** return the full
application on every response and in every event, never a delta. The same
schema serves Get Application, Withdraw Application and events.

`permalink_url` is the authoritative page for the full application on the
Provider's site. The application programming interface (API) returns the
current state. The full application stays on that page.

### Status Lifecycle

The Landlord drives the application through the Provider. `approved` and
`declined` are the Landlord's current decision and can change. Only
`withdrawn` is final. The Agent sets it when the Renter withdraws through the
Agent; the Provider sets it only when the Renter withdraws on the Provider's
own site or channels. When the unit is rented to someone else or leaves the
market, the Provider sets `declined` with a `listing_unavailable` message. The
first status after completion is the Provider's current view, which can already
be past `submitted`, for example when the Renter applied for the same unit
another way before.

```mermaid
stateDiagram-v2
    [*] --> submitted
    [*] --> under_review
    [*] --> approved
    [*] --> declined
    submitted --> under_review
    under_review --> approved
    under_review --> declined
    approved --> declined
    declined --> approved
    approved --> under_review
    declined --> under_review
    submitted --> withdrawn: Renter withdraws
    under_review --> withdrawn: Renter withdraws
    approved --> withdrawn: Renter withdraws
    declined --> withdrawn: Renter withdraws
    withdrawn --> [*]
```

### Status Values

- **`submitted`**: The Landlord has the application but has not acted on it. The
  Agent waits for events.
- **`under_review`**: The Landlord is reviewing the application. The Agent keeps
  the Renter informed.
- **`approved`**: The Landlord has approved the application. The Agent tells the
  Renter and keeps accepting events, because the decision can change.
- **`declined`**: The Landlord has denied the application, or, with a
  `listing_unavailable` message, the unit was rented to someone else or left
  the market. The Agent tells the Renter and keeps accepting events, because
  the decision can change.
- **`withdrawn`**: The Renter withdrew the application, through the Agent or on
  the Provider's site or channels. The status is final; the Agent stops
  tracking the application.

### Error Handling

The `messages[]` array carries errors, warnings and informational messages about
the application. `ucp.status` is `success` when the response carries the
application and `error` when it carries only error information. The `severity`
field prescribes the Agent's next step:

| Severity | Meaning | Agent Action |
| :--- | :--- | :--- |
| `recoverable` | The Agent can resolve the condition in band. | Fix the inputs and send the operation again. |
| `unrecoverable` | No application exists to act on, the unit is no longer available, or the request cannot be accepted as sent. | Stop, or send the Renter to `permalink_url`. |

An application has no handoff status, so Providers **MUST NOT** use the
`requires_buyer_input` or `requires_buyer_review` severities on it.

#### Standard Errors

| Code | Severity | Description |
| :--- | :--- | :--- |
| `not_found` | `unrecoverable` | The application does not exist or belongs to another Agent. |
| `listing_unavailable` | `unrecoverable` | The unit was rented to someone else or left the market. It comes with `status` `declined`. |
| `invalid` | `recoverable` | A conversation entry has a wrong value. |
| `capabilities_incompatible` | `unrecoverable` | A conversation entry was sent while Conversation is not active on applications. |

Adding a conversation entry to a `withdrawn` application is refused with the
transport error `invalid_state` (OpenRental addition). See the
[Reference](../../reference.md) page for every message and transport error code.

When the application does not exist, the response is an
[error response](../../reference.md#error-response) with `ucp.status: "error"`:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "not_found",
      "content": "Application not found.",
      "severity": "unrecoverable"
    }
  ]
}
```

## Events

Providers push application updates to the Agent by webhook. The body is the same
current-state snapshot as Get Application: the full application with its `ucp`
envelope. Providers **MUST** send an event when an application is created, on
every status change, and, when the Conversation extension is active, on every
Landlord conversation entry. After the event for `withdrawn`, Providers **MUST
NOT** send further events for that application.

| Event | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| Application Event Webhook | `POST` | Agent-provided `webhook_url` | The Provider sends the current application to the Agent. |

Each event carries the headers in
[Webhook Headers](../../signatures.md#webhook-headers) and is signed, verified,
deduplicated and acknowledged as [Webhooks](../../signatures.md#webhooks)
requires. The Agent accepts an application event only when the application
came from a session it created at this Provider, and answers `404` otherwise.
This prevents one Provider from sending events about another Provider's
applications.

### Webhook URL Configuration

The Agent provides its webhook URL in the `config` of its
`dev.openrental.leasing.application` capability entry, in the Agent profile it
advertises in the `UCP-Agent` header. The Provider reads the URL from that
profile.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `webhook_url` | string (URI) | **Required** | URL where the Provider sends this capability's events. |

For example, the capability entry in an Agent profile:

```json
{
  "dev.openrental.leasing.application": [
    {
      "version": "2026-12-01",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/application",
      "schema": "https://openrental.dev/schemas/2026-12-01/application.json",
      "config": { "webhook_url": "https://agent.example/openrental/webhooks/applications" }
    }
  ]
}
```

### Example

The Landlord asks the applicant a question while reviewing. The Provider sends
the full application, conversation included; the status does not change:

<!-- ucp:example schema=application direction=response extensions=conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "under_review",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "conversation": {
    "entries": [
      {
        "id": "cve_01",
        "from": "landlord",
        "content": "Thanks for applying. Could you move in a week earlier, on January 8?",
        "created_at": "2026-11-18T10:00:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-18T10:00:00Z"
}
```

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **SHOULD** rely on events as the primary update channel and use Get Application
  to reconcile `submitted` and `under_review` applications, for example once a
  day.
- **MAY** stop reconciling an application once it is `approved`, `declined` or
  `withdrawn`. For `approved` and `declined`, the Provider still sends an event
  for any later change.
- **MUST NOT** withdraw an application without the Renter's approval.
- **SHOULD** treat application data as ephemeral and discard it when the Renter
  no longer needs it.

### Provider

- **MUST** accept Withdraw Application from every status and **MUST NOT** change
  a `withdrawn` application afterwards.
- **MAY** set `withdrawn` when the Renter withdraws on the Provider's own site
  or channels, and **MUST NOT** set it for any other reason.
- **MUST** set `declined` with an `unrecoverable` `listing_unavailable` error
  when the unit is rented to someone else or leaves the market.

## Capability Schema Definition

The Application resource. It appears only in responses and events; an Agent
never sends it. A field marked **Extension** is added by that official extension
and is present only when the extension is active on the application.

The application carries only what the Agent needs to follow it. The Agent
already holds the Renter's data from the session, and the Provider shows the
full application at `permalink_url`. The Renter's data, `consent` and `message`
stay on the session named by `application_session_id`.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `ucp` | [Response envelope](../../reference.md#response-envelope) | **Required** | Protocol version, status and the capabilities active on this application. |
| `id` | string | **Required** | Application ID, assigned by the Provider. |
| `status` | string | **Required** | **Enum:** `submitted`, `under_review`, `approved`, `declined`, `withdrawn`. |
| `application_session_id` | string | **Required** | The session this application was completed from. |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing applied for. |
| `permalink_url` | string (URI) | **Required** | Page on the Provider's site where the Renter can see the application. |
| `submitted_at` | string (date-time) | Optional | When the application reached the Landlord. |
| `messages` | Array[[Message](../../reference.md#message)] | Optional | Errors, warnings and information about the application. |
| `links` | Array[[Link](../../reference.md#link)] | **Required** | Includes `terms_of_service` and `privacy_policy`. |
| `created_at` | string (date-time) | **Required** | When the application was created. |
| `updated_at` | string (date-time) | **Required** | When the application last changed. |
| `conversation` | [Conversation](../extensions/conversation.md#conversation) | Optional | **Extension:** [Conversation](../extensions/conversation.md). Entries between the Landlord and the Renter, oldest first. |

Providers **MAY** add their own fields through
[provider extensions](../../provider-extensions.md).

## Operations

The Application capability defines the following logical operations.

| Operation | Description |
| :--- | :--- |
| **Get Application** | Returns the current state of an application. |
| **Withdraw Application** | Withdraws the application for the Renter. |
| **Add Conversation Entry** | Adds a Renter entry to the conversation. Requires the [Conversation](../extensions/conversation.md) extension. |

Withdraw Application and Add Conversation Entry carry an idempotency key. A retry
with the same key and the same body returns the stored response. See the
[REST Binding](../../rest.md) for headers and status codes.

### Get Application

Returns the current-state snapshot of an application. Only the Agent that
created the session can read the application; for any other Agent, and for an
unknown ID, the Provider returns an error response with `not_found`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The application ID. |

**Output:** the Application.

### Withdraw Application

Tells the Provider that the Renter no longer wants to rent the unit. Withdraw is a
command, not an update: it carries no body. It is accepted from `submitted`,
`under_review`, `approved` and `declined`. Withdrawing a `withdrawn` application
returns it unchanged and sends no event, as
[Repeated Commands](../../reference.md#repeated-commands) describes. Otherwise the
Provider stops processing the application and sends one last event for the
status change.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The application ID. |

**Output:** the Application with `status` `withdrawn`.

<!-- ucp:example schema=application direction=response extensions=conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "withdrawn",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "conversation": {
    "entries": [
      {
        "id": "cve_01",
        "from": "landlord",
        "content": "Thanks for applying. Could you move in a week earlier, on January 8?",
        "created_at": "2026-11-18T10:00:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-19T09:00:00Z"
}
```

### Add Conversation Entry

Adds a Renter entry to the application's conversation. It exists only when the
[Conversation](../extensions/conversation.md) extension is active on
applications; otherwise the Provider returns an error response with
`capabilities_incompatible`. The body is the
conversation entry request, carrying only `content`, plain text the Renter
approved. A `withdrawn` application is refused with `invalid_state`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The application ID. |
| `content` | string | **Required** | The entry text. 1 to 2000 characters, plain text. |

**Output:** the Application, with the new entry last in `conversation.entries`.

For example, the Renter's answer to the Landlord's question:

<!-- ucp:example schema=conversation_entry_request -->
```json
{
  "content": "Yes, January 8 works for me."
}
```

## Transport Bindings

The abstract operations above are bound to transport protocols as defined below:

- [Application REST Binding](rest.md): the RESTful API mapping of these
  operations, with examples. The rules every capability shares, such as
  headers, status codes and signing, are on the service-level [REST
  Binding](../../rest.md) page.

## Entities

The Application uses only shared types. Listing and the types Message and Link
are defined on the [Reference](../../reference.md) page. The Conversation type is defined on the
[Conversation](../extensions/conversation.md) extension page.
