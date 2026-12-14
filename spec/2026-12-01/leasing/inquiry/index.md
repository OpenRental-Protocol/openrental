# Inquiry Capability

- **Capability Name:** `dev.openrental.leasing.inquiry`

## Overview

An **inquiry** is a question the Renter sends to a listing through the Agent, such
as whether the unit is still available or whether pets are allowed. Creating an
inquiry hands the question to the Provider, which passes it to the Landlord as a
lead. An inquiry has no draft state.

Without the [Conversation](../extensions/conversation.md) extension, the Landlord
answers the Renter outside the protocol, on the channels the Renter's consent
allows. With it, the question opens a conversation: the Landlord's replies come
back to the Agent as events, and the Agent can send follow-up entries the Renter
approves.

### Flow Overview

```mermaid
sequenceDiagram
    participant R as Renter
    participant A as Agent
    participant P as Provider
    participant L as Landlord
    R->>A: Approves the question and the consent statement
    A->>P: Create Inquiry
    P-->>A: Inquiry (sent)
    P->>L: Delivers the question
    alt Conversation active
        L->>P: Replies
        P->>A: Inquiry event (answered)
        A->>R: Shows the reply
    else Conversation not active
        L->>R: Replies by email, text or call, as consented
    end
```

1. The Agent shows the Renter the question, the data it will send and the consent
   statement, and records the Renter's approval.
2. The Agent creates the inquiry. The Provider accepts it, returns it as `sent`
   and delivers it to the Landlord.
3. With Conversation active, each Landlord reply arrives as an event with the
   full inquiry, and the Agent adds Renter entries with Add Conversation Entry.
4. Without Conversation, the Landlord replies to the Renter directly, outside the
   protocol.

### Consent

Every inquiry carries `consent`: the Renter's approval to share the inquiry's data
with this one listing, and the contact channels the Provider may use. It covers
the question and the conversation that follows it. It never covers a tour request
or an application, which carry their own consent. The rules are in
[Consent](../../index.md#consent). Without Conversation, the Landlord can reply
only on the channels the consent allows.

The Landlord needs a way to reach the Renter, so every create carries a
`renter` with `first_name` and a contact the consent allows, as
[Renter Contact](../../index.md#renter-contact) requires.

### Client Reference

**`client_reference`** is the Agent's own reference for the request. The
Provider echoes it back on the inquiry, as
[Client Reference](../../reference.md#client-reference) describes.

### Validation

An inquiry is validated as [Validation](../../index.md#validation) describes:
unknown top-level fields are dropped with `field_ignored`, and an unknown field
inside a [closed object](../../reference.md#validation) is refused with
`400 invalid_request`, so nothing is sent. What is specific to inquiries:

- An inquiry cannot be fixed after it is sent. A create with a `missing` or
  `invalid` required field (`listing`, `message`) or a `renter` the Landlord
  cannot reach (see [Consent](#consent)) is refused with an error response,
  and nothing is sent. The Agent fixes the field and creates the inquiry again
  with a new idempotency key.
- A wrong value in an optional field is dropped, not stored, and reported with
  an `invalid` `warning` on its path; the inquiry is still sent. The Agent
  **MUST NOT** create the inquiry again because of that warning, since the
  Provider already accepted the question.

An inquiry carries the core fields that listing-site leads share and, where
the Provider activates them for this capability,
[Move](../extensions/move.md) for the move-in date and
[Conversation](../extensions/conversation.md). Household, financials and the
other application data extend only
[Application Sessions](../application-session/index.md). A Provider that
collects more on its own leads, such as pets, income or a short introduction,
adds those fields through a [provider extension](../../provider-extensions.md).

### Screening

A Provider **MAY** screen an inquiry before it passes it on. When it will not
pass the inquiry on, for example because it looks like spam, its contact cannot
be verified or the Provider's own policy excludes it, it refuses the create
with an `unrecoverable` `request_refused` error and a `continue_url` to the
listing page, as for `listing_unavailable`, and nothing is stored. A Provider
refuses only at create. Once it returns the inquiry as `sent`, it delivers it.

### Status Lifecycle

An inquiry is `sent` once created. When the Conversation extension is active, the
first Landlord entry makes it `answered`; later entries from either side leave it
`answered`. An inquiry has no final status.

```mermaid
stateDiagram-v2
    [*] --> sent
    sent --> answered: first Landlord entry
```

### Status Values

- **`sent`**: The Provider accepted the question and will deliver it to the
  Landlord; it need not have reached the Landlord yet. Without
  Conversation this is the only status; the Agent tells the Renter to expect a
  reply on the consented channels.
- **`answered`**: The Landlord has replied at least once through the
  conversation. Only with Conversation active. The Agent shows the Renter each
  reply.

### Error Handling

The `messages[]` array carries errors, warnings and informational messages about
the inquiry. `ucp.status` is `success` when the response carries the inquiry and
`error` when it carries only error information. The `severity` field prescribes
the Agent's next step:

| Severity | Meaning | Agent Action |
| :--- | :--- | :--- |
| `recoverable` | The Agent can resolve the condition in band. | Fix the inputs and create the inquiry again. |
| `unrecoverable` | No inquiry exists or can be created. | Stop, or hand off through `continue_url` when present. |

An inquiry has no handoff status, so Providers **MUST NOT** use the
`requires_buyer_input` or `requires_buyer_review` severities on it.

#### Standard Errors

| Code | Severity | Description |
| :--- | :--- | :--- |
| `missing` | `recoverable` | A required field is absent. On create, the inquiry is refused. |
| `invalid` | `recoverable` | A field the create needs has a wrong value. The inquiry is refused. |
| `listing_unavailable` | `unrecoverable` | The listing is unknown, unpublished, already rented, or not open to inquiries through the protocol. |
| `request_refused` | `unrecoverable` | The Provider will not pass this inquiry on to the Landlord (see [Screening](#screening)). The inquiry is refused. |
| `not_found` | `unrecoverable` | The inquiry does not exist or belongs to another Agent. |
| `capabilities_incompatible` | `unrecoverable` | A conversation entry was sent while Conversation is not active on inquiries. |

The `warning` code `invalid` reports a wrong optional value that was dropped,
and the `info` code `field_ignored` reports a dropped top-level field. See the
[Reference](../../reference.md) page for every message and transport error code.

A refused create returns an [error response](../../reference.md#error-response)
with `ucp.status: "error"` and no inquiry. For example, a create whose `renter`
has no contact field, while the consent allows email:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": { "version": "2026-08-25", "status": "error" },
  "messages": [
    {
      "type": "error",
      "code": "missing",
      "path": "$.renter.email",
      "content": "An email address is required so the landlord can reply.",
      "severity": "recoverable"
    }
  ]
}
```

## Events

When the Conversation extension is active on inquiries, the Provider pushes each
Landlord reply to the Agent by webhook. The body is the full inquiry with its
`ucp` envelope, a current-state snapshot that includes the whole conversation.
Without Conversation, the Provider sends no inquiry events.

Providers **MUST** send an event on every Landlord conversation entry, which
includes the change from `sent` to `answered`.

| Event | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| Inquiry Event Webhook | `POST` | Agent-provided `webhook_url` | The Provider sends the current inquiry to the Agent. |

Each event carries the headers in
[Webhook Headers](../../signatures.md#webhook-headers) and is signed, verified,
deduplicated and acknowledged as [Webhooks](../../signatures.md#webhooks)
requires.

### Webhook URL Configuration

The Agent provides its webhook URL in the `config` of its
`dev.openrental.leasing.inquiry` capability entry, in the Agent profile it
advertises in the `UCP-Agent` header. The Provider uses it only when Conversation
is active on inquiries.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `webhook_url` | string (URI) | Optional | URL where the Provider sends this capability's events. **Required** when the Agent declares Conversation. |

For example, the capability entry in an Agent profile:

```json
{
  "dev.openrental.leasing.inquiry": [
    {
      "version": "2026-12-01",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/inquiry",
      "schema": "https://openrental.dev/schemas/2026-12-01/inquiry.json",
      "config": { "webhook_url": "https://agent.example/openrental/webhooks/inquiries" }
    }
  ]
}
```

### Example

The Landlord answers the question. The Provider sends the full inquiry, now
`answered`:

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD7R0C3V",
  "status": "answered",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Send my question to this listing.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0043"
  },
  "message": "Is the unit still available in January, and are cats allowed?",
  "move": {
    "move_in_date": "2027-01-15"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01",
        "from": "renter",
        "content": "Is the unit still available in January, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      },
      {
        "id": "cve_02",
        "from": "landlord",
        "content": "Yes, it is available from January 1. One cat is fine.",
        "created_at": "2026-11-16T22:14:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T22:14:00Z"
}
```

Webhooks are signed by the Provider and verified by the Agent as
[Webhook Verification](../../signatures.md#webhook-verification) requires. The Agent
confirms the inquiry is one it created at this Provider before accepting the
event.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** obtain the Renter's approval of the question, the data sent with it and
  the consent statement before Create Inquiry.
- **MUST** declare `webhook_url` for inquiries when it declares Conversation.

### Provider

- **MUST** deliver the question to the Landlord once it returns the inquiry as
  `sent`, and **MUST NOT** refuse it afterwards.

## Capability Schema Definition

The Inquiry resource. A field marked **Extension** is added by that official
extension and is present only when the extension is active on inquiries.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `ucp` | [Response envelope](../../reference.md#response-envelope) | **Required**; omit in requests | Protocol version, status and the capabilities active on this inquiry. |
| `id` | string | **Required**; omit in requests | Inquiry ID, assigned by the Provider. |
| `status` | string | **Required**; omit in requests | **Enum:** `sent`, `answered`. |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing the question is about. |
| `renter` | [Renter](../../reference.md#renter) | **Required** | The Renter asking, with `first_name` and a contact the consent allows. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval to share this data with this listing. |
| `message` | string | **Required** | The question. 1 to 2000 characters. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference, echoed back. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals for relevance and localization. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data observed by the Agent, for abuse prevention. |
| `messages` | Array[[Message](../../reference.md#message)] | Response only | Errors, warnings and information about the inquiry. Not to be confused with `message`, the Renter's text to the Landlord. |
| `links` | Array[[Link](../../reference.md#link)] | **Required**; omit in requests | Includes `terms_of_service` and `privacy_policy`. |
| `created_at` | string (date-time) | **Required**; omit in requests | When the inquiry was created. |
| `updated_at` | string (date-time) | **Required**; omit in requests | When the inquiry last changed. |
| `move` | [Move](../extensions/move.md#move) | Optional | **Extension:** [Move](../extensions/move.md). The Renter's desired move-in date. |
| `conversation` | [Conversation](../extensions/conversation.md#conversation) | Response only | **Extension:** [Conversation](../extensions/conversation.md). The question as the first Renter entry, then every reply, oldest first. |

Providers **MAY** add their own fields through
[provider extensions](../../provider-extensions.md), such as `site_a_lead` from
Site A's example extension `example.site-a.leasing.lead`.

## Operations

The Inquiry capability defines the following logical operations.

| Operation | Description |
| :--- | :--- |
| **Create Inquiry** | Sends a question to the listing. |
| **Get Inquiry** | Returns the current state of an inquiry. |
| **Add Conversation Entry** | Adds a Renter entry to the conversation. Requires the [Conversation](../extensions/conversation.md) extension. |

An inquiry cannot be updated or canceled once sent. Create Inquiry and Add
Conversation Entry carry an idempotency key. A retry with the same key and the
same body returns the stored response; the same key with a different body is
refused. See the [REST Binding](../../rest.md) for
headers and status codes.

### Create Inquiry

The Agent calls Create Inquiry once the Renter has approved the question and the
consent statement. The Provider validates and screens the request, returns the
inquiry as `sent`, and delivers the question to the Landlord. With Conversation active,
`message` becomes the first Renter entry of `conversation.entries`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval. |
| `message` | string | **Required** | The question, 1 to 2000 characters. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `renter` | [Renter](../../reference.md#renter) | **Required** | The Renter asking, with `first_name` and a contact the consent allows. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data. |
| Extension fields | | Optional | Fields of every extension active on inquiries. |

**Output:** the Inquiry. When the Provider refuses the create, an error response
and no inquiry.

For example, a question with the Renter's move-in date:

<!-- ucp:example schema=inquiry op=create direction=request extensions=move,conversation -->
```json
{
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "message": "Is the unit still available in January, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Send my question to this listing.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0043"
  },
  "move": {
    "move_in_date": "2027-01-15"
  }
}
```

The Provider sends the question and opens the conversation:

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD7R0C3V",
  "status": "sent",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Send my question to this listing.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0043"
  },
  "message": "Is the unit still available in January, and are cats allowed?",
  "move": {
    "move_in_date": "2027-01-15"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01",
        "from": "renter",
        "content": "Is the unit still available in January, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

Lead details that only one listing site collects travel in that site's provider
extension. For example, at a Provider that publishes Site A's example extension
`example.site-a.leasing.lead`, and with the Agent declaring it too, the same
question can carry a short introduction, pets and a move-in timeframe in
`site_a_lead`:

<!-- ucp:example schema=inquiry op=create direction=request extensions=move,example.site-a.leasing.lead -->
```json
{
  "listing": {
    "url": "https://site-a.example/rentals/4417-main-st-2b"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "message": "Is the unit still available in January, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Send my question and lead details to this listing.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0045"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "site_a_lead": {
    "move_in_timeframe": "two_months",
    "introduction": "Software engineer relocating from Austin for a new job.",
    "pets": [
      { "type": "cat", "count": 1 }
    ]
  }
}
```

### Get Inquiry

Returns the current-state snapshot of an inquiry. Only the Agent that created an
inquiry can read it; for any other Agent, and for an unknown ID, the Provider
returns an error response with `not_found`.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The inquiry ID. |

**Output:** the Inquiry.

### Add Conversation Entry

Adds a Renter entry, such as a follow-up question, to the inquiry's conversation.
It exists only when the [Conversation](../extensions/conversation.md) extension
is active on inquiries; otherwise the Provider returns an error response with
`capabilities_incompatible`. The body
carries only `content`, plain text the Renter approved. A Renter entry leaves the
status unchanged.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The inquiry ID. |
| `content` | string | **Required** | The entry text. 1 to 2000 characters, plain text. |

**Output:** the Inquiry, with the new entry last in `conversation.entries`.

<!-- ucp:example schema=conversation_entry_request -->
```json
{
  "content": "Thanks! Is there parking for one car?"
}
```

## Transport Bindings

The abstract operations above are bound to transport protocols as defined below:

- [Inquiry REST Binding](rest.md): the RESTful API mapping of these
  operations, with examples. The rules every capability shares, such as
  headers, status codes and signing, are on the service-level [REST
  Binding](../../rest.md) page.

## Entities

The Inquiry uses only shared types. Listing, Renter, Consent and Client
Reference, and the types Message, Link, Context and Signals, are defined on
the [Reference](../../reference.md) page. Extension types are defined on each
extension's page.
