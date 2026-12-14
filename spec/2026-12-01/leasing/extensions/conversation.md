# Conversation Extension

## Overview

The Conversation extension carries plain-text replies between the Landlord and
the Renter on an inquiry, a tour request or a rental application.

**Key features:**

- An ordered, immutable list of entries on the resource
- Renter entries added through a dedicated operation
- Landlord entries delivered as webhooks with the whole resource

**Dependencies:**

- [Inquiry Capability](../inquiry/index.md)
- [Tour Request Capability](../tour-request/index.md)
- [Application Capability](../application/index.md)

The extension is named `conversation`, not `messages`, because `messages[]`
already carries errors, warnings and notices (see
[Messages](../../reference.md#messages)).

## Discovery

Providers advertise Conversation support in their profile:

```json
{
  "dev.openrental.leasing.conversation": [
    {
      "version": "2026-12-01",
      "extends": [
        "dev.openrental.leasing.inquiry",
        "dev.openrental.leasing.tour_request",
        "dev.openrental.leasing.application"
      ],
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/conversation/",
      "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json"
    }
  ]
}
```

An Agent that declares `conversation` **MUST** also declare a `webhook_url` in
the config of each parent capability it uses, because Landlord entries arrive
only as webhooks.

## Schema

When this extension is active, inquiries, tour requests and applications gain a
response-only `conversation` object. Agents never send `conversation` in a
create or update. They add entries with [Add Conversation Entry](#add-conversation-entry).

### Conversation

`conversation` is a [closed object](../../reference.md#validation), and so is each entry.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `entries` | Array[[Entry](#entry)] | **Required** | Every entry, oldest first. |

### Entry

| Name | Type | Requirement | Description |
|---|---|---|---|
| `id` | string | **Required** | Provider-assigned identifier, unique within the resource. Maximum 255 characters. |
| `from` | string | **Required** | Who wrote the entry. **Enum:** `renter`, `landlord`. |
| `content` | string | **Required** | Plain text. 1 to 2000 characters. |
| `created_at` | string | **Required** | When the Provider recorded the entry, as an RFC 3339 date-time. |

### Add Conversation Entry Request

The body of an [Add Conversation Entry](#add-conversation-entry) request. It is
a [closed object](../../reference.md#validation).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `content` | string | **Required** | Plain text from the Renter. Minimum 1, maximum 2000 characters. |

## Conversation Rules

- Entries are immutable. Providers **MUST NOT** edit, reorder or remove an
  entry once it appears.
- Entries are plain text. The extension carries no attachments and no
  formatting.
- Providers **MUST** split a Landlord reply longer than 2000 characters into
  consecutive `landlord` entries, in order, so no text is lost.
- On an inquiry, the create's `message` becomes the first `renter` entry.
- On a tour request, the create's `message`, when sent, becomes the first
  `renter` entry. A tour request created without one, and an application,
  start with an empty `entries` array.
- With `conversation` active, an inquiry moves from `sent` to `answered` when
  the first `landlord` entry is recorded. Later entries leave it `answered`.
- Without `conversation`, the Landlord replies outside the protocol, on the
  channels `consent.contact` allows.

## Operations

| Operation | Description |
|---|---|
| [Add Conversation Entry](#add-conversation-entry) | Adds a Renter entry to the conversation on a resource. |

### Add Conversation Entry

The Agent adds a Renter entry with a `POST` to the resource's `conversation`
path: `/inquiries/{id}/conversation`, `/tour-requests/{id}/conversation` or
`/applications/{id}/conversation`.

- Agents **MUST** add an entry only with the Renter's approval of its content.
- Providers **MUST** answer `201` with the whole resource, including the new
  entry.
- A resource that no longer takes entries answers `409 invalid_state`. These
  are a `withdrawn` application and a `canceled` or `completed` tour request.
- A resource on which `conversation` is not active answers `200` with an
  error response whose message code is `capabilities_incompatible`.
- An unknown resource, or one another Agent created, answers `200` with an
  error response whose message code is `not_found`.

**Inputs**

| Name | Type | Requirement | Description |
|---|---|---|---|
| `content` | string | **Required** | Plain text from the Renter. Minimum 1, maximum 2000 characters. |

**Output:** the whole inquiry, tour request or application, with
`conversation.entries` ending in the new entry.

**Request behavior:**

- The body is an [Add Conversation Entry Request](#add-conversation-entry-request),
  sent with an `Idempotency-Key` like every `POST`.

**Response behavior:**

- Every response for the resource carries the complete `conversation` object
  (a current-state snapshot), never only the new entries.

## Webhooks

Providers **MUST** send a webhook for every `landlord` entry to the
`webhook_url` in the Agent's config for the parent capability. The body is the
whole resource with its `ucp` envelope, so a missed webhook never leaves a gap.
Agents deduplicate by `Webhook-Id` and keep the copy with the newest
`updated_at` (see [Signatures and Security](../../signatures.md#webhooks)).

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** show every `landlord` entry to the Renter.
- **MUST NOT** answer the Landlord on the Renter's behalf without the Renter's
  approval.

### Provider

- **MUST** tell the Landlord, in its own interface, that replies reach the
  Renter through the Renter's Agent.

## Examples

### Renter Follows Up on an Inquiry

The Landlord has answered the Renter's inquiry. The Renter asks a follow-up
question.

**Request**

<!-- ucp:example schema=conversation_entry_request -->
```json
{
  "content": "Thanks! Is there a pet deposit or pet rent for a cat, and how much is it?"
}
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_5Rt8",
  "status": "answered",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Send my question and details to the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "message": "Is the unit still available, and are cats allowed?",
  "conversation": {
    "entries": [
      {
        "id": "cve_01",
        "from": "renter",
        "content": "Is the unit still available, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      },
      {
        "id": "cve_02",
        "from": "landlord",
        "content": "Yes, it is available January 1. Our pet policy allows one cat.",
        "created_at": "2026-11-16T22:14:00Z"
      },
      {
        "id": "cve_03",
        "from": "renter",
        "content": "Thanks! Is there a pet deposit or pet rent for a cat, and how much is it?",
        "created_at": "2026-11-16T22:30:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T22:30:00Z"
}
```

### Landlord Writes on an Application

The Landlord asks the applicant a question. The Provider sends the whole
application to the `webhook_url` in the Agent's application config.

**Webhook body**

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
  "id": "ora_9Lm4",
  "status": "under_review",
  "application_session_id": "ors_7Kq2",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "conversation": {
    "entries": [
      {
        "id": "cve_11",
        "from": "landlord",
        "content": "Could you start the lease on December 15 instead of January 1?",
        "created_at": "2026-11-18T17:02:00Z"
      }
    ]
  },
  "permalink_url": "https://rentals.example.com/applications/ora_9Lm4",
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "submitted_at": "2026-11-16T20:20:00Z",
  "created_at": "2026-11-16T20:20:00Z",
  "updated_at": "2026-11-18T17:02:00Z"
}
```

### Entry on a Withdrawn Application

The Renter has withdrawn the application, so the Provider refuses a new entry.

**Response**

<!-- ucp:example schema=error -->
```json
{
  "code": "invalid_state",
  "content": "Application ora_9Lm4 is withdrawn and takes no new conversation entries."
}
```
