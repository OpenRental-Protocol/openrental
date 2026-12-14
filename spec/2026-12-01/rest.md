# REST Binding

This page specifies the REST binding of the `dev.openrental.leasing` service:
how an Agent finds the endpoint, and the headers, status codes, errors, signing,
webhooks and security rules that every capability shares. Each capability's
REST page lists only its own operations, examples and codes:

| Capability | REST page |
|---|---|
| Application Session | [Application Session REST Binding](leasing/application-session/rest.md) |
| Application | [Application REST Binding](leasing/application/rest.md) |
| Inquiry | [Inquiry REST Binding](leasing/inquiry/rest.md) |
| Tour Request | [Tour Request REST Binding](leasing/tour-request/rest.md) |

The OpenAPI 3.1 document
[`rest.openapi.json`](https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json)
describes every operation, header and response.

## Protocol Fundamentals

### Discovery

Providers advertise the REST binding in their profile at `/.well-known/ucp`,
as described in [Discovery](index.md#discovery). The binding is the
`dev.openrental.leasing` service entry whose `transport` is `rest`:

```json
{
  "version": "2026-12-01",
  "spec": "https://openrental.dev/spec/2026-12-01/",
  "transport": "rest",
  "schema": "https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json",
  "endpoint": "https://api.example.com/openrental"
}
```

- `endpoint` is the base URL of every operation.
- `schema` is the OpenAPI document for this binding.
- An Agent profile's service entry has no `endpoint`. The Agent names where it
  receives each capability's events in that capability's `config`, as
  `webhook_url` (see [Webhooks](#webhooks)).

### Base URL

Every endpoint is a path relative to the Provider's `endpoint`. With the entry
above, Create Inquiry is `POST https://api.example.com/openrental/inquiries`.
Webhooks travel the other way: the Provider posts them to the `webhook_url` in
the Agent profile.

### Content Types

- **Request**: `application/json`
- **Response**: `application/json`

Request and response bodies **MUST** be valid JSON as specified in
[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259). Get, Complete, Cancel and
Withdraw carry no request body. A body over 64 KiB is refused with
`413 body_too_large`.

### Transport Security

Endpoints and webhook URLs are served over HTTPS with Transport Layer Security
(TLS) 1.3 or later, as [Transport Security](signatures.md#transport-security)
requires.

## Operations

| Operation | Method | Endpoint | Description |
|---|---|---|---|
| [Create Application Session](leasing/application-session/rest.md#create-application-session) | `POST` | `/application-sessions` | Create a draft application for one listing. |
| [Get Application Session](leasing/application-session/rest.md#get-application-session) | `GET` | `/application-sessions/{id}` | Get the current-state snapshot of a session. |
| [Update Application Session](leasing/application-session/rest.md#update-application-session) | `PUT` | `/application-sessions/{id}` | Replace the session with a full replacement body. |
| [Complete Application Session](leasing/application-session/rest.md#complete-application-session) | `POST` | `/application-sessions/{id}/complete` | Submit the application to the Landlord. |
| [Cancel Application Session](leasing/application-session/rest.md#cancel-application-session) | `POST` | `/application-sessions/{id}/cancel` | Abandon a session that has not been completed. |
| [Get Application](leasing/application/rest.md#get-application) | `GET` | `/applications/{id}` | Get the current-state snapshot of an application. |
| [Withdraw Application](leasing/application/rest.md#withdraw-application) | `POST` | `/applications/{id}/withdraw` | Withdraw the application on the Renter's behalf. |
| [Create Inquiry](leasing/inquiry/rest.md#create-inquiry) | `POST` | `/inquiries` | Send a question to the listing. |
| [Get Inquiry](leasing/inquiry/rest.md#get-inquiry) | `GET` | `/inquiries/{id}` | Get the current-state snapshot of an inquiry. |
| [Create Tour Request](leasing/tour-request/rest.md#create-tour-request) | `POST` | `/tour-requests` | Ask to tour the unit. |
| [Get Tour Request](leasing/tour-request/rest.md#get-tour-request) | `GET` | `/tour-requests/{id}` | Get the current-state snapshot of a tour request. |
| Add Conversation Entry | `POST` | `/inquiries/{id}/conversation`, `/tour-requests/{id}/conversation`, `/applications/{id}/conversation` | Send a Renter entry to the Landlord. Requires the [Conversation](leasing/extensions/conversation.md) extension. |

## HTTP Headers

The OpenAPI document declares these headers as parameters, and
[Signatures and Security](signatures.md) defines their rules.

**Request headers:**

| Header | Required | Description |
|---|---|---|
| `UCP-Agent` | **Yes** | The Agent profile URL as an RFC 8941 Dictionary: `profile="https://agent.example/.well-known/ucp"`. See [Identity](signatures.md#identity). |
| `Idempotency-Key` | **Yes** on `POST` and `PUT` | A unique key with at least 128 bits of entropy, such as a UUID v4. At most 255 characters. See [Idempotency](signatures.md#idempotency). |
| `Request-Id` | **Yes** | A UUID that identifies the request for tracing. See [Request-Id](signatures.md#request-id). |
| `Content-Type` | **Yes** with a body | `application/json`. |
| `Content-Digest` | **Yes** with a body | `sha-256` digest of the raw body bytes ([RFC 9530](https://www.rfc-editor.org/rfc/rfc9530)). See [Content Digest](signatures.md#content-digest). |
| `Signature-Input` | **Yes** | Signed components, `created` and `keyid` ([RFC 9421](https://www.rfc-editor.org/rfc/rfc9421)). `created` is at most 300 seconds from the Provider's clock. |
| `Signature` | **Yes** | The signature value. |
| `Accept-Language` | No | Preferred language for human-readable content. `context.language` overrides it when present. |

**Response headers:**

| Header | Required | Description |
|---|---|---|
| `Content-Type` | **Yes** with a body | `application/json`. |
| `Request-Id` | **Yes** | The `Request-Id` of the request. |
| `Content-Digest` | **Yes** on signed responses | `sha-256` digest of the raw response body. |
| `Signature-Input` | No | Response signature components and `keyid`. See [Response Signing](#response-signing). |
| `Signature` | No | The response signature value. |
| `Idempotent-Replayed` | No | `true` when the response is the stored result of an earlier request with the same key and body (OpenRental addition). |
| `Retry-After` | No | Seconds to wait, on `409 idempotency_in_progress`, `429` and `503`. |
| `WWW-Authenticate` | **Yes** on `401` | The authentication scheme, for example `Signature realm="ucp"`. |

**Webhook headers** are listed in [Webhook Headers](signatures.md#webhook-headers):
`UCP-Agent` with the Provider profile URL, `Webhook-Id`, `Webhook-Timestamp`,
`Content-Type`, `Content-Digest`, `Signature-Input` and `Signature`, plus a
recommended `Request-Id`.

## Protocol Mechanics

### Status Codes

| Status Code | Description |
|---|---|
| `200 OK` | The request was processed. The body is the resource, possibly with `messages`. It is an [error response](reference.md#error-response) instead when no resource was created, when no resource exists for this Agent, or when a capability or extension the operation needs is not active. |
| `201 Created` | A create made a new resource, or Add Conversation Entry added an entry. |
| `400 Bad Request` | The request is malformed: the `Idempotency-Key` is missing or too long, a closed object has an unknown field, a value has the wrong type, `consent` is absent or invalid on a create or update, the profile URL is invalid, or the digest or algorithm is wrong. |
| `401 Unauthorized` | The signature is missing or invalid, or its key is not in the Agent profile. |
| `403 Forbidden` | The Provider does not accept requests from this Agent profile. |
| `409 Conflict` | Idempotency key reuse, a request still in progress, or an operation the resource's status does not allow. A repeated command is answered `200` instead (see [Repeated Commands](reference.md#repeated-commands)). |
| `413 Content Too Large` | The body is over 64 KiB. |
| `422 Unprocessable Content` | The protocol version is not supported, or the Agent profile is malformed. |
| `424 Failed Dependency` | The Agent profile could not be fetched. |
| `429 Too Many Requests` | Rate limit exceeded. |
| `500 Internal Server Error` | An unexpected condition on the Provider. |
| `503 Service Unavailable` | The idempotency store failed, or the Provider is temporarily unavailable. |

Each capability's REST page says what `200`, `201` and `409` mean for its own
operations.

### Error Responses

OpenRental separates [business outcomes and transport errors](reference.md#business-outcomes-and-transport-errors).
Providers **MUST** return a business outcome with HTTP `200`, or `201` when a
create makes a new resource or a conversation entry is added, and a transport
error with the HTTP status its code has in
[Transport Errors](reference.md#transport-errors).

#### Transport Errors

A transport error is a non-2xx response whose body is
[`error.json`](https://openrental.dev/schemas/2026-12-01/error.json): a `code`,
a human-readable `content`, and optionally a `continue_url`. Nothing is stored
when a transport error is returned. The codes below have the same meaning on
every operation; [Transport Errors](reference.md#transport-errors) lists every
code, and each capability's REST page lists the `invalid_state` cases of its
operations.

| Code | HTTP | Description |
|---|---|---|
| `invalid_request` | 400 | A closed object has an unknown field (for example `renter.ssn`), a value has the wrong type, `consent` is absent or invalid on a create or update, or `Idempotency-Key` is missing or too long (OpenRental addition). |
| `idempotency_conflict` | 409 | The `Idempotency-Key` was used with a different body (OpenRental addition). |
| `idempotency_in_progress` | 409 | A request with the same key is still running (OpenRental addition). |
| `invalid_state` | 409 | The resource's status does not allow the operation (OpenRental addition). |
| `body_too_large` | 413 | The body is over 64 KiB (OpenRental addition). |

Signature and profile failures (`invalid_profile_url`, `digest_mismatch`,
`algorithm_unsupported`, `signature_missing`, `signature_invalid`,
`key_not_found`, `profile_not_trusted`, `profile_malformed`,
`profile_unreachable`), `version_unsupported` and `rate_limited` are defined in
[Error Codes](signatures.md#error-codes) and
[Transport Errors](reference.md#transport-errors).

A create whose `renter` carries a field the closed `renter` object does not
define:

<!-- ucp:example schema=error -->
```http
HTTP/1.1 400 Bad Request
Content-Type: application/json
Request-Id: 4c5d6e7f-8091-4a2b-b3c4-d5e6f7081929

{
  "code": "invalid_request",
  "content": "$.renter.ssn is not an allowed field."
}
```

A request signed with a key the Agent profile does not publish:

<!-- ucp:example schema=error -->
```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json
WWW-Authenticate: Signature realm="ucp"
Request-Id: 7f8091a2-b3c4-4d5e-a6f7-08192a3b4c5d

{
  "code": "key_not_found",
  "content": "keyid agent-2026-11 is not in the keys of https://agent.example/.well-known/ucp."
}
```

#### Business Outcomes

A business outcome is returned with the
[response envelope](reference.md#response-envelope). When a resource exists, it
is the resource with `messages`. When none exists, it is an
[error response](reference.md#error-response) with `ucp.status: "error"`:

- A create refused for a business reason, such as a rented listing, carries
  `listing_unavailable`, or `missing` or `invalid` for an inquiry or tour
  request that cannot be created as sent, or `request_refused` for one the
  Provider will not pass on.
- A request for an unknown resource, or for one that belongs to another Agent,
  carries `not_found`.
- A request that needs a capability or extension that is not active, such as a
  conversation entry where `conversation` is not active, carries
  `capabilities_incompatible`.

A top-level field that is neither core nor from an active extension is dropped
and answered with an `info` message `field_ignored`, as
[Validation](index.md#validation) describes.

For example, a request from an Agent whose profile shares no capability with
the Provider:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {}
  },
  "messages": [
    {
      "type": "error",
      "code": "capabilities_incompatible",
      "content": "No compatible capabilities in the intersection.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://www.example.com/listings/4127-elm-st-unit-4b"
}
```

### Retries

Agents **MUST** wait the `Retry-After` time before retrying a request answered
`409 idempotency_in_progress`, `429` or `503`. A retry that resends the same
request keeps its `Idempotency-Key`, as [Idempotency](signatures.md#idempotency)
describes.

## Message Signing

Requests, webhooks and some responses carry HTTP Message Signatures
([RFC 9421](https://www.rfc-editor.org/rfc/rfc9421)) made with keys from the
signer's profile. [Signatures and Security](signatures.md) defines the
components, algorithms and verification.

### Request Signing

Every request is signed with a key from the Agent profile's `keys`, as
[Request Signing](signatures.md#request-signing) requires. Every signature
covers `@method`, `@authority`, `@path` and `ucp-agent`, and carries a
`created` time no more than 300 seconds from the Provider's clock.

| Request | Added components |
|---|---|
| `POST` or `PUT` with a body: Create, Update, Add Conversation Entry | `idempotency-key`, `content-digest`, `content-type` |
| `POST` without a body: Complete, Cancel, Withdraw | `idempotency-key` |
| `GET` | None |

### Response Signing

Response signatures cover `@status`, `content-digest` and `content-type`, made
with a key from the Provider profile's `keys`.
[Response Signing](signatures.md#response-signing) asks Providers to sign
Complete Application Session responses, because they record that the
application was submitted. Signatures are optional on every other response and
on error responses.

### Webhook Signing

Webhook signatures cover `@method`, `@authority`, `@path`, `ucp-agent`,
`content-digest`, `content-type`, `webhook-id` and `webhook-timestamp`, made
with a key from the Provider profile's `keys`. The Agent verifies each webhook
as [Webhook Verification](signatures.md#webhook-verification) specifies.

## Webhooks

A webhook is a `POST` from the Provider to the `webhook_url` the Agent profile
names in the `config` of the resource's capability. Its body is the whole
resource with its `ucp` envelope, as a current-state snapshot.
[Webhooks](signatures.md#webhooks) defines delivery, headers, signing,
verification and acknowledgement, and each capability lists the events it
sends:

| Capability | Events | Example |
|---|---|---|
| Application | [Events](leasing/application/index.md#events) | [Application Event Webhook](leasing/application/rest.md#application-event-webhook) |
| Inquiry, when Conversation is active | [Events](leasing/inquiry/index.md#events) | [Inquiry Event Webhook](leasing/inquiry/rest.md#inquiry-event-webhook) |
| Tour Request | [Events](leasing/tour-request/index.md#events) | [Tour Request Event Webhook](leasing/tour-request/rest.md#tour-request-event-webhook) |

The Agent acknowledges a verified webhook with any `2xx` status. The body is
optional and **MAY** carry the `ucp` envelope. An event about a resource the
Agent did not create is answered `404`, and the Provider does not retry it.
Any other answer, including `401` for a failed signature, makes the Provider
retry under the same `Webhook-Id` for up to 72 hours. See
[Acknowledgement](signatures.md#acknowledgement).

For example, an acknowledgement with the optional body:

<!-- ucp:example schema=ucp:ucp def=base target=$.ucp -->
```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success"
  }
}
```

## Security Considerations

[Signatures and Security](signatures.md) covers authentication, transport
security, allowlists and intermediaries. In addition:

- **Authorization**: A resource belongs to the Agent it was created for, and
  the Provider answers any other Agent exactly as for an unknown resource, as
  [Business Outcomes and Transport Errors](reference.md#business-outcomes-and-transport-errors)
  requires. This prevents probing resource IDs.
- **Webhook authorization**: The Agent accepts a webhook only for a resource
  that is its own at the Provider that signed it, as step 4 of
  [Webhook Verification](signatures.md#webhook-verification) requires. This
  prevents one Provider from sending events about another Provider's
  resources.
- **Data minimization**: Objects that carry personal data are
  [closed objects](reference.md#validation). An unknown field inside one is
  `400 invalid_request`, and nothing is stored. This prevents storing data
  such as a Social Security number by accident.
- **Consent**: The Provider contacts the Renter only on the channels the
  resource's `consent` allows (see [Consent](index.md#consent)).
- **Provider pages**: `continue_url` and a tour request's `permalink_url` act
  for the Renter on the Provider's site, so the Agent gives them only to the
  Renter (see [Continue URL](index.md#continue-url) and
  [Tour Page](leasing/tour-request/index.md#tour-page)).

## Conformance

### Agent

An Agent conforms to the REST binding when it:

- Sends `UCP-Agent`, `Request-Id`, `Signature-Input` and `Signature` on every
  request ([Identity](signatures.md#identity),
  [Request-Id](signatures.md#request-id),
  [Request Signing](signatures.md#request-signing)).
- Sends `Idempotency-Key` on every `POST` and `PUT`, with a new key whenever
  the body changes ([Idempotency](signatures.md#idempotency)).
- Sends `Content-Type` and `Content-Digest` on every request with a body
  ([Content Digest](signatures.md#content-digest)).
- Checks `ucp.status` and `messages` before reading resource data
  ([Messages and Errors](index.md#messages-and-errors)).
- Follows `Retry-After` on `409 idempotency_in_progress`, `429` and `503`
  ([Retries](#retries)).
- Verifies every webhook, deduplicates it by `Webhook-Id`, acknowledges it
  with a `2xx` and answers `404` for a resource it did not create
  ([Webhook Verification](signatures.md#webhook-verification),
  [Acknowledgement](signatures.md#acknowledgement)).

### Provider

A Provider conforms to the REST binding when it:

- Serves every endpoint over HTTPS with TLS 1.3 or later
  ([Transport Security](signatures.md#transport-security)).
- Verifies the request signature and `Content-Digest` before processing a
  request ([Request Signing](signatures.md#request-signing)).
- Honors `Idempotency-Key` ([Idempotency](signatures.md#idempotency)) and
  echoes `Request-Id` on every response ([Request-Id](signatures.md#request-id)).
- Returns business outcomes with `200` or `201` and transport errors with
  their codes ([Error Responses](#error-responses)).
- Echoes the capabilities and extensions active on the resource in
  `ucp.capabilities` ([Capabilities in Responses](index.md#capabilities-in-responses)).
- Signs every webhook, sends it only to the Agent's `webhook_url`, and retries
  failed deliveries other than `404` with backoff under the same `Webhook-Id`,
  for up to 72 hours
  ([Delivery](signatures.md#delivery)).
