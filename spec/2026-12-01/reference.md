# Reference

This page defines the messages, error codes and shared entities used by every
OpenRental capability. Shared types such as Message, Link and Policy are
referenced from their own schemas, which are published under
`https://ucp.dev/2026-08-25/schemas/`.

## Messages

`messages[]` (plural) is the Provider's list of errors, warnings and notices
about a resource. It is unrelated to `message` (singular), the Renter's free
text to the Landlord on inquiries and application sessions.

A **message** is an entry in a resource's `messages[]` array that reports an
error, a warning or a notice about the request or the resource
([`message.json`](https://ucp.dev/2026-08-25/schemas/common/types/message.json)).

- `path` is an RFC 9535 JSONPath into the response, such as
  `$.financials.credit_score_range`.
- `content` is human-readable and `content_type` is `plain` (the default) or
  `markdown`.
- Consumers **MUST** tolerate codes they do not recognize, and act on `type`
  and `severity` alone.

### Message Types

| Type | Required fields | Meaning |
|---|---|---|
| `error` | `type`, `code`, `content`, `severity` | Something blocks progress. `severity` says who can resolve it. |
| `warning` | `type`, `code`, `content` | Something the Agent **MUST** show the Renter. `presentation: "disclosure"` means it **MUST NOT** be hidden or dismissed. |
| `info` | `type`, `content` | A notice that needs no action. |

### Severity

`severity` appears on errors only. The values keep the word "buyer" from the
Universal Commerce Protocol (UCP), so any UCP agent understands them; in
OpenRental the buyer is the Renter.

| Severity | Meaning | Agent Action |
|---|---|---|
| `recoverable` | The Agent can resolve the condition in band. | Fix the inputs and send the request again. |
| `requires_buyer_input` | The Provider needs data it cannot collect through the protocol. | Hand off to the Renter through `continue_url`. |
| `requires_buyer_review` | The Renter must review or authorize something on the Provider's site, such as an application fee or consent to tenant screening. | Hand off to the Renter through `continue_url`. |
| `unrecoverable` | No resource exists to act on, or the request can never succeed. | Tell the Renter; retry only with new inputs, or hand off when `continue_url` is present. |

- Errors with a `requires_*` severity **MUST** appear only when the resource
  `status` is `requires_escalation`.
- A response whose `status` is `requires_escalation` **MUST** carry at least
  one of them, next to the `continue_url` that
  [Continue URL](index.md#continue-url) requires.
- Only Complete Application Session leads to `requires_escalation`. Before
  Complete, a step only the Renter can take is a `warning` with the same code
  (see [Renter Steps](leasing/application-session/index.md#renter-steps)).

### Message Codes

Codes are open strings. The tables list every code OpenRental uses.

#### Error Codes

| Code | Severity | Description |
|---|---|---|
| `missing` | `recoverable` | A required field is absent. `path` names it. On a session, the session stays `incomplete`; on an inquiry or tour request, the create is refused. |
| `invalid` | `recoverable` | A field has a wrong value: a format, range or pattern failure, or a rule the schema cannot express (see [Validation](#validation)). |
| `listing_unavailable` | `unrecoverable` | The listing is unknown, unpublished, already rented, or not open to this request through the protocol. On a create it comes in an error response; an open application session or tour request whose listing becomes unavailable is `canceled` with it, and an application whose unit is rented to someone else or leaves the market is `declined` with it. |
| `request_refused` | `unrecoverable` | The Provider will not pass this inquiry or tour request on to the Landlord, for example because it looks like spam, the contact cannot be verified, or the Provider's own policy excludes it. It comes only in an error response to a create. |
| `not_found` | `unrecoverable` | The resource does not exist or was created by another Agent. |
| `fee_required` | `requires_buyer_review` | On `requires_escalation`: the Renter must pay a fee, such as an application fee or a holding deposit, at `continue_url`. |
| `screening_consent_required` | `requires_buyer_review` | On `requires_escalation`: the Renter must consent to tenant screening, such as a credit or background check, at `continue_url`. |
| `more_information_required` | `requires_buyer_input` | On `requires_escalation`: the Provider needs data the Agent cannot send, for example from an extension the Agent did not activate. The Renter supplies it at `continue_url`. |
| `capabilities_incompatible` | `unrecoverable` | A capability or extension the operation needs is not in the intersection, such as adding a conversation entry where `conversation` is not active. |
| `signal` | `recoverable` | The Provider needs a signal; `path` names it. |

#### Warning and Info Codes

| Code | Type | Description |
|---|---|---|
| `fee_required`, `screening_consent_required`, `more_information_required` | `warning` | Before Complete: a step only the Renter can take, which Complete will hand off through `continue_url`. |
| `continue_url_expiring` | `warning` | On `requires_escalation`: `continue_url` stops working soon, at `expires_at`. |
| `invalid` | `warning` | On a create: a wrong optional value was dropped and not stored, and the resource was created without it. `path` names the dropped value. See [Validation](#validation). |
| `dev.openrental.leasing.policy.fair_housing` | `warning` | The fair housing notice, with `presentation: "disclosure"`. See [Policy](#policy). |
| `field_ignored` | `info` | A top-level field is neither core nor from an active extension, or a create-only field was sent on an update. It was ignored and not stored. |
| `signal` | `info` | A signal would help; `path` names it. |

A Provider **MAY** define its own codes. Its codes **MUST** start with the same
`<provider>_` prefix as its extension fields (see
[Provider Extensions](provider-extensions.md#field-naming)), for example
`site_a_residence_required` from the concept provider Site A (see
[Provider Extensions](provider-extensions.md#lead-fields-by-listing-site)).
Agents treat an unknown code by its `type` and `severity`.

## Business Outcomes and Transport Errors

OpenRental separates two kinds of failure, as defined in
[Error Handling](https://ucp.dev/2026-08-25/specification/overview/#error-handling) in the UCP specification.

A **business outcome** is the result of a request the Provider processed. It is
returned with HTTP `200`, or `201` when a create makes a new resource, and a
body carrying the `ucp` envelope. When a resource exists, the outcome is the resource with
`messages[]`. When no resource exists, it is an
[Error Response](#error-response) with `ucp.status: "error"`.

A **transport error** is a non-2xx response for a request the Provider could
not process: the profile could not be fetched, the signature did not verify,
the body was malformed. Its body is a [Transport Error](#transport-error).
Nothing is stored when a transport error is returned.

- A create refused for a business reason **MUST** return an error response
  and no `id`: `listing_unavailable` for a rented listing, or
  `request_refused` for an inquiry or tour request the Provider will not pass
  on.
- A get, update or other operation on an unknown resource, or on one that
  belongs to another Agent, **MUST** return an error response with
  `not_found`. Both cases look the same, so resource IDs cannot be probed.
- A resource belongs to the Agent that created it. An application belongs to
  the Agent whose session created it, and a tour request the Provider created
  belongs to the Agent whose application its `application_id` names.

Error responses and transport errors carry `continue_url` as
[Continue URL](index.md#continue-url) describes.

For example, a create for a listing that has been rented:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": { "version": "2026-08-25", "status": "error" },
  "messages": [
    {
      "type": "error",
      "code": "listing_unavailable",
      "path": "$.listing.url",
      "content": "This unit has been rented and no longer accepts applications.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://rentals.example.com/listings/4417-main-st-2b"
}
```

A negotiation that leaves no usable capability is also a business outcome:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": { "version": "2026-08-25", "status": "error", "capabilities": {} },
  "messages": [
    {
      "type": "error",
      "code": "capabilities_incompatible",
      "content": "This provider does not accept tour requests through OpenRental.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://rentals.example.com/listings/4417-main-st-2b"
}
```

### Repeated Commands

Complete Application Session, Cancel Application Session and Withdraw
Application are **commands**: they carry no body and move the resource to a
status. A command whose result the resource already has returns `200` with the
resource unchanged, and the Provider sends no event. That is Complete on a
`complete_in_progress`, `requires_escalation` or `completed` session, Cancel on
a `canceled` session and Withdraw on a `withdrawn` application.
`409 invalid_state` is only for a command the status rules out, such as
Complete on a `canceled` session or Cancel on a `completed` one.

## Transport Errors

The table lists every transport error code. `500` and `503` carry no
OpenRental code. Responses for `429` and `503`
**SHOULD** carry `Retry-After`, and
responses for `401` carry `WWW-Authenticate`.

| Code | HTTP | Description |
|---|---|---|
| `invalid_request` | 400 | A closed object has an unknown field, a value has the wrong type, `consent` is absent or invalid on a create or update, or a required header such as `Idempotency-Key` is absent or too long. (OpenRental addition) |
| `invalid_profile_url` | 400 | The `UCP-Agent` profile URL is missing, malformed or not `https`. |
| `digest_mismatch` | 400 | `Content-Digest` does not match the raw body. |
| `algorithm_unsupported` | 400 | The signature's key uses an algorithm the verifier does not support. |
| `signature_missing` | 401 | `Signature` or `Signature-Input` is absent. |
| `signature_invalid` | 401 | The signature does not verify, required components are not covered, or `created` is absent or more than 300 seconds from the verifier's clock. |
| `key_not_found` | 401 | The `keyid` is not in the signer's profile `keys`. |
| `profile_not_trusted` | 403 | The Provider accepts only listed Agent profiles, and this one is not listed. |
| `idempotency_conflict` | 409 | The `Idempotency-Key` was already used with a different body. (OpenRental addition) |
| `idempotency_in_progress` | 409 | A request with the same key is still running. Carries `Retry-After`. (OpenRental addition) |
| `invalid_state` | 409 | The resource's status does not allow the operation, such as updating a completed session, canceling a completed session or adding a conversation entry to a withdrawn application. A repeated command is not one (see [Repeated Commands](#repeated-commands)). (OpenRental addition) |
| `body_too_large` | 413 | The body is over 64 KiB. (OpenRental addition) |
| `version_unsupported` | 422 | The Agent's protocol version is not supported. |
| `profile_malformed` | 422 | The fetched profile is not valid JSON or violates the profile schema. |
| `profile_unreachable` | 424 | The profile could not be fetched (timeout or non-2xx). |
| `rate_limited` | 429 | Too many requests. (OpenRental addition) |

A Provider that cannot read or write its idempotency store answers `503`
without processing the request. Unexpected failures are `500`. Every other transport
error body carries a `code`, so `body_too_large` and `rate_limited`
name the cause of a `413` or `429`.

A Provider that switches a capability off removes it from its profile. Requests
for it then get a [business outcome](#business-outcomes-and-transport-errors)
with `capabilities_incompatible`, as for any capability that is not active.

`invalid_state` is a transport error although the resource exists, because the
operation was not performed and nothing changed. The Agent gets the resource to
see its current status.

For example, an unknown field inside `renter`:

<!-- ucp:example schema=error -->
```json
{
  "code": "invalid_request",
  "content": "Unknown field $.renter.ssn. Nothing was stored."
}
```

## Validation

Providers validate a request against the composed schema: the resource schema
plus the schema of every extension active on that resource. The top level of
every resource is open, so a newer extension never breaks an older Provider.
Objects that carry personal data, and a few small fixed shapes, are closed:
`renter`, `consent` with its `contact`, `occupants[]`, `financials` with its
`income`, `other_income[]` and `credit_score_range`, `employment`,
`rental_history` with its residences and their addresses, `move`,
`tour_booking` with its windows, a tour request's `slot`, `conversation` with
its entries, and the conversation entry request. Closed objects carry no `ucp`
member.
Closing these objects is an OpenRental addition. It keeps a field such as a
Social Security number from being stored by accident.

Providers **MUST** handle JSON Schema failures by keyword:

| Failure | Result |
|---|---|
| Unknown top-level field (not core, not from an active extension), or a create-only field on an update | Dropped, never stored, and answered with an `info` message `field_ignored` on its path. |
| `additionalProperties` inside a closed object, or `type` anywhere | `400 invalid_request`; nothing is stored. |
| Any failure inside `consent`, or `consent` absent, on a create or update | `400 invalid_request`; nothing is stored. |
| `required` | A `missing` message on the field's path. |
| Any other keyword (`enum`, `format`, `pattern`, `minimum`, `maxLength`, …) | An `invalid` message on the field's path. |

Rules a schema cannot express are also `invalid` messages. Examples are a
credit score range whose `min` is greater than its `max`, a name on an
occupant who is not a `co_applicant` or `guarantor`, an `occupant_count` that
differs from the number of occupants, and a `tour_request_id` for another
listing.

A wrong value in an optional field is handled by resource. On an application
session it is stored and reported with an `invalid` error, and the session
stays `incomplete` until the Agent fixes it. The exception is
`tour_request_id`, which cannot be updated: an invalid one is dropped on create
with an `invalid` warning, and the session is created without a prefill. On an
inquiry or tour request the create is refused only when a field the request
needs is `missing` or `invalid`, or when `application_id` on a tour request is
`invalid`. Any other wrong value is dropped, not stored, and reported with an
`invalid` warning on the created resource. The Provider reports it as a warning, because a
`recoverable` error would lead the Agent to create the resource again and make
a duplicate.

## Entities

### Response Envelope

Every response and webhook body carries a `ucp` object
([`ucp.json#/$defs/base`](https://ucp.dev/2026-08-25/schemas/ucp.json)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `version` | string | **Required** | The protocol version used to process the request: `2026-08-25`. |
| `status` | string | Optional | **Enum:** `success`, `error`. Default `success`. |
| `capabilities` | object | Optional | The capabilities active on this resource, keyed by name, each an array of objects with a `version`. |

Consumers **MUST** ignore members of `ucp` they do not recognize. Extensions
**MUST NOT** add data inside `ucp`.

### Link

A labeled URL to a page on the Provider's site
([`link.json`](https://ucp.dev/2026-08-25/schemas/common/types/link.json)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `type` | string | **Required** | Open vocabulary; well-known values: `terms_of_service`, `privacy_policy`. |
| `url` | string | **Required** | Absolute URL of the page. |
| `title` | string | Optional | Display text. When absent, consumers derive it from `type`. |
| `id` | string | Optional | Identifier when the link names an addressable resource. |

Every resource's `links[]` includes a `terms_of_service` and a
`privacy_policy` link (see [Policies and Links](index.md#policies-and-links)).
Consumers display an unknown `type` by its `title` or omit it.

### Policy

A rule that applies to the resource, such as the Landlord's rental criteria
([`policy.json`](https://ucp.dev/2026-08-25/schemas/common/types/policy.json)).
Application sessions carry `policies[]`.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `type` | string | **Required** | Reverse-domain policy type. Open vocabulary; see the table below. |
| `description` | object | **Required** | Human-readable summary with at least one of `plain`, `markdown` or `html`. |
| `applies_to` | Array[string] | Optional | RFC 9535 JSONPath targets in the response. When absent, the policy applies to the whole resource. |
| `url` | string | Optional | Link to the full policy document. |

OpenRental defines three well-known policy types. Providers **MAY** define
their own types in their own domain, and Agents **MUST** tolerate unknown
types by presenting their `description`.

| Type | Description |
|---|---|
| `dev.openrental.leasing.policy.application` | The Landlord's rental criteria: income-to-rent ratio, occupancy limits, required documents. |
| `dev.openrental.leasing.policy.screening` | The tenant screening policy: checks performed (credit, background, eviction history), the application fee, the screening company. |
| `dev.openrental.leasing.policy.fair_housing` | The fair housing notice for the listing, such as an equal housing opportunity statement. |

When the Provider requires the fair housing notice to be shown, it **MUST** add
a `warning` message with `code` equal to the policy type,
`presentation: "disclosure"`, and `path` set to `$.listing`. The Agent **MUST**
show that warning to the Renter and **MUST NOT** hide or dismiss it.

<!-- ucp:example schema=ucp:common/types/policy -->
```json
{
  "type": "dev.openrental.leasing.policy.fair_housing",
  "description": {
    "plain": "Equal housing opportunity. We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
  },
  "url": "https://rentals.example.com/fair-housing"
}
```

<!-- ucp:example schema=ucp:common/types/message -->
```json
{
  "type": "warning",
  "code": "dev.openrental.leasing.policy.fair_housing",
  "path": "$.listing",
  "presentation": "disclosure",
  "content": "Equal housing opportunity. We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
}
```

### Message

See [Messages](#messages). Fields of each type:

| Name | Type | Requirement | Description |
|---|---|---|---|
| `type` | string | **Required** | **Enum:** `error`, `warning`, `info`. |
| `code` | string | **Required** on errors and warnings | A code from [Message Codes](#message-codes) or a provider code. |
| `content` | string | **Required** | Human-readable text. |
| `content_type` | string | Optional | **Enum:** `plain`, `markdown`. Default `plain`. |
| `path` | string | Optional | RFC 9535 JSONPath to the field or object concerned. |
| `severity` | string | **Required** on errors | **Enum:** `recoverable`, `requires_buyer_input`, `requires_buyer_review`, `unrecoverable`. |
| `presentation` | string | Optional; warnings only | `notice` (default) or `disclosure`. |
| `image_url` | string | Optional; warnings only | A visual element the warning requires. |
| `url` | string | Optional; warnings only | Reference page for more information. |

### Listing

The listing a resource is about
([`common.json#/$defs/listing`](https://openrental.dev/schemas/2026-12-01/common.json)).
It is an open object.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `url` | string | **Required** | The listing page the Renter is looking at. Maximum 2048 characters. |
| `id` | string | Optional | The Provider's own listing ID, when known. Maximum 255 characters. |
| `unit` | string | Optional | Unit within a building. Maximum 100 characters. |
| `model_id` | string | Optional | Floorplan or unit model in a multifamily property. Maximum 255 characters. |

<!-- ucp:example schema=common def=listing -->
```json
{
  "url": "https://rentals.example.com/listings/4417-main-st",
  "unit": "2B"
}
```

The Provider identifies the listing from `url`, because only the Provider knows
how its own URLs map to listings (OpenRental addition).

- Providers **MUST** identify the listing from `url`, and **MUST** accept any
  URL of their own that leads to it, such as one with query parameters, a
  share link or a page on a mobile host.
- Providers **SHOULD** return their listing ID in `id` and the listing's
  canonical page in `url` in every response, so the Agent can store them.
- Agents **SHOULD** send `id` only when they know the Provider's listing ID,
  for example from an earlier response, and **SHOULD NOT** derive it from
  the URL.
- When `id` names a different listing than `url`, `url` wins: the Provider
  replaces `id` with its own and adds an `invalid` warning at `$.listing.id`.
- A `url` that leads to no listing the Provider takes requests for is refused
  with `listing_unavailable`, as for a listing that is no longer available.

### Renter

A **Renter** is the prospective tenant who sends the inquiry, requests the tour or
applies, and who is the primary applicant on an application session. The same
`renter` object is used on inquiries, tour requests and application sessions
([`common.json#/$defs/renter`](https://openrental.dev/schemas/2026-12-01/common.json)).
It is a closed object: no other personal data is accepted.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `first_name` | string | Optional | 1 to 100 characters. |
| `last_name` | string | Optional | 1 to 100 characters. |
| `email` | string | Optional | **Format:** email. Maximum 254 characters. |
| `phone_number` | string | Optional | E.164 format. **Pattern:** `^\+[1-9][0-9]{6,14}$`. |

These are the contact fields every listing site's leads carry. A
self-introduction to the Landlord travels in `message`, or in a Provider's own
extension, such as `site_a_lead` from the concept provider Site A (see
[Provider Extensions](provider-extensions.md#site-a-lead-details)).

Each capability page states which `renter` fields it needs before the resource
can progress. An inquiry or tour request needs the contact that
[Renter Contact](index.md#renter-contact) describes.

### Consent

The Renter's approval to share the resource's data with this one listing, and
the channels the Provider may use to contact the Renter
([`common.json#/$defs/consent`](https://openrental.dev/schemas/2026-12-01/common.json)).
It is a closed object. [Consent](index.md#consent) states when it is required
and how Providers honor it.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `granted_at` | string | **Required** | When the Renter approved, as an RFC 3339 date-time. |
| `statement` | string | **Required** | The text the Renter approved. 1 to 2000 characters. |
| `contact` | [Contact](#contact) | **Required** | Channels the Provider may use. |

#### Contact

| Name | Type | Requirement | Description |
|---|---|---|---|
| `email` | boolean | **Required** | The Provider may email the Renter. |
| `sms` | boolean | **Required** | The Provider may text the Renter. |
| `calls` | boolean | **Required** | The Provider may call the Renter. |

Consent names one listing and the contact channels for this request; it does
not record marketing or data-use choices.

<!-- ucp:example schema=common def=consent -->
```json
{
  "granted_at": "2026-11-16T19:58:00Z",
  "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
  "contact": { "email": true, "sms": false, "calls": false }
}
```

### Client Reference

The Agent's own reference for the request
([`common.json#/$defs/client_reference`](https://openrental.dev/schemas/2026-12-01/common.json)).
It is an open object.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `id` | string | Optional | The Agent's own ID for this request. Maximum 255 characters. |

Providers store `client_reference` and echo it back on the resource. A second
create with the same `id` creates a second resource.
Retries are made safe by the `Idempotency-Key` (see
[Idempotency](signatures.md#idempotency)).

### Application Confirmation

The rental application a completed session created
([`common.json#/$defs/application_confirmation`](https://openrental.dev/schemas/2026-12-01/common.json)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `id` | string | **Required** | The application ID. |
| `permalink_url` | string | **Required** | Page on the Provider's site where the Renter can see the application. |
| `label` | string | Optional | Human-readable reference shown to the Renter. |

<!-- ucp:example schema=common def=application_confirmation -->
```json
{
  "id": "ora_9Lm4",
  "permalink_url": "https://rentals.example.com/applications/ora_9Lm4",
  "label": "Application R-20417"
}
```

### Error Response

The body of a business outcome with no resource
([`error_response.json`](https://ucp.dev/2026-08-25/schemas/common/types/error_response.json)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `ucp` | object | **Required** | The envelope, with `status: "error"`. |
| `messages` | Array[[Message](#message)] | **Required** | At least one message saying why. |
| `continue_url` | string | Optional | A page where the Renter can continue. |

### Transport Error

The body of a non-2xx response
([`error.json`](https://openrental.dev/schemas/2026-12-01/error.json)).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `code` | string | **Required** | A code from [Transport Errors](#transport-errors). Open string. |
| `content` | string | **Required** | Human-readable description. |
| `continue_url` | string | Optional | A page where the Renter can continue. |

### Signals and Context

Creates and updates **MAY** carry `context` and `signals`
([`context.json`](https://ucp.dev/2026-08-25/schemas/common/types/context.json),
[`signals.json`](https://ucp.dev/2026-08-25/schemas/common/types/signals.json)).
See [Context and Signals](index.md#context-and-signals).
