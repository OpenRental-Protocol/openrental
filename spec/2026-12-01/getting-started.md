# Getting Started with OpenRental

This guide walks through one rental application from both sides: the Agent
that applies for a Renter, and the Provider, the listing site or property
management system that hosts the listing. It covers discovery,
negotiation, creating and updating an application session,
completing it, and following the application through webhooks. The normative
rules are in the [Overview](index.md) and the capability pages; this page
shows how they fit together.

## Prerequisites

- An HTTPS endpoint for each party. The examples use
  `https://api.rentals.example.com/openrental` for the Provider and
  `https://agent.example` for the Agent.
- An EC P-256 signing key for each party, published as a JSON Web Key (JWK)
  in its profile.
- A library for HTTP Message Signatures (RFC 9421) and JSON Schema 2020-12.

## High-Level Flow

```mermaid
sequenceDiagram
    autonumber
    participant R as Renter
    participant A as Agent
    participant P as Provider
    A->>P: GET /.well-known/ucp
    P-->>A: Business profile
    R->>A: Approves data and consent statement
    A->>P: POST /application-sessions
    P-->>A: 201 session (incomplete, messages)
    A->>P: PUT /application-sessions/{id}
    P-->>A: 200 session (ready_for_complete)
    R->>A: Approves submission
    A->>P: POST /application-sessions/{id}/complete
    P-->>A: 200 session (completed, application)
    P->>A: Webhook: application (submitted)
    A-->>P: 200 acknowledgement
```

1. **Discover**: the Agent fetches the Provider's profile from the listing's
   origin.
2. **Negotiate**: every request names the Agent profile; the Provider computes
   which capabilities and extensions are active.
3. **Create**: the Agent starts an application session with the data the
   Renter approved.
4. **Update**: the Agent resolves messages by resending the whole session.
5. **Complete**: the Agent submits; the session names the new application.
6. **Follow**: the Provider sends the application to the Agent's webhook on
   every change.

## For Agent Developers

### 1. Publish a Profile

The Agent profile lists the capabilities and extensions the Agent supports,
its signing keys, and where webhooks go. The Agent hosts it at a stable `https`
URL and names it in the `UCP-Agent` header of every request:

<!-- ucp:example schema=ucp:profile def=platform_schema -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.openrental.leasing": [
        {
          "version": "2026-12-01",
          "transport": "rest",
          "spec": "https://openrental.dev/spec/2026-12-01/",
          "schema": "https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json"
        }
      ]
    },
    "capabilities": {
      "dev.openrental.leasing.application_session": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/application-session/",
          "schema": "https://openrental.dev/schemas/2026-12-01/application_session.json"
        }
      ],
      "dev.openrental.leasing.application": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/application/",
          "schema": "https://openrental.dev/schemas/2026-12-01/application.json",
          "config": { "webhook_url": "https://agent.example/openrental/webhooks" }
        }
      ],
      "dev.openrental.leasing.move": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json"
        }
      ],
      "dev.openrental.leasing.household": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/household/",
          "schema": "https://openrental.dev/schemas/2026-12-01/household.json"
        }
      ],
      "dev.openrental.leasing.rental_history": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/rental-history/",
          "schema": "https://openrental.dev/schemas/2026-12-01/rental_history.json"
        }
      ]
    },
    "payment_handlers": {}
  },
  "keys": [
    {
      "kid": "agent-2026-11",
      "kty": "EC",
      "crv": "P-256",
      "x": "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
      "y": "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
      "use": "sig",
      "alg": "ES256"
    }
  ]
}
```

The Agent declares only what it can fill from data the Renter approves. An
extension the Agent does not declare is not active, so the Provider does not
expect its fields. Household and Rental History exist only on application
sessions. Move also extends tour requests and inquiries, but this Agent
declares neither, so Move is active on sessions only. A listing site's own
fields, such as the concept listing site Site A's example
`example.site-a.leasing.lead`, become active only when the Agent declares that
[provider extension](provider-extensions.md) too.

### 2. Discover the Provider

The Renter gives the Agent a listing URL, such as
`https://rentals.example.com/listings/4417-main-st-2b`. If the link redirects,
for example a short or shared link, the Agent follows it to the final page
first. The Agent fetches `https://rentals.example.com/.well-known/ucp` and
checks three things:

- The profile lists the `dev.openrental.leasing` service and the
  `application_session` capability. If not, the Agent sends the Renter to the
  listing page instead.
- Every `schema` URL host matches the authority of its entry's name
  (`openrental.dev` for `dev.openrental.leasing.*`).
- The service entry has an `endpoint`, the base URL for requests.

The Agent computes the same intersection the Provider will, so it knows in
advance which extensions it may send on each resource. A full Provider profile
is on the [Overview](index.md#discovery) page.

### 3. Create an Application Session

Before the first request, the Agent shows the Renter the data it will send and
the consent statement, and records the Renter's approval. It then creates the
session. The request is signed with a `created` time, and carries an
`Idempotency-Key` and a `Request-Id`. The Agent keeps the key with the request
until it has an answer, so a resend after a crash cannot create a second
session. Signature values on this page are placeholders:

<!-- ucp:example schema=application_session op=create direction=request extensions=move,household,rental_history -->
```http
POST /openrental/application-sessions HTTP/1.1
Host: api.rentals.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 6f1d2c8e-4b7a-4f0e-9a51-2c3d4e5f6a7b
Request-Id: 0b9c8d7e-6f5a-4b3c-8d2e-1f0a9b8c7d6e
Content-Digest: sha-256=:Yk7QSQMRboEe2Dzu7ba7tgUpSUH0um7Z3QVlspl/XyU=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:cyzcDBB/hLIrbTLgywOd+B12RpsQ/NGiVkm5LRqSlMqHsWIZEZGQvjTSMo1/6eWGtQpa1PVAKDCDFHUeBKqnRg==:

{
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": { "id": "maya-4417-main-2b" },
  "move": { "move_in_date": "2027-01-01" },
  "occupants": [{ "id": "occ_1", "role": "primary", "age_group": "adult" }],
  "rental_history": {
    "residences": [
      {
        "address": {
          "address_locality": "Austin",
          "address_region": "TX",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true
      }
    ]
  }
}
```

The Provider stores the session and says what is still needed. Here the phone
number is missing, so the session is `incomplete` with a `recoverable` message:

<!-- ucp:example schema=application_session direction=response extensions=move,household,rental_history -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 0b9c8d7e-6f5a-4b3c-8d2e-1f0a9b8c7d6e

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "incomplete",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "client_reference": { "id": "maya-4417-main-2b" },
  "move": { "move_in_date": "2027-01-01" },
  "occupants": [{ "id": "occ_1", "role": "primary", "age_group": "adult" }],
  "rental_history": {
    "residences": [
      {
        "address": {
          "address_locality": "Austin",
          "address_region": "TX",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true
      }
    ]
  },
  "messages": [
    {
      "type": "error",
      "code": "missing",
      "path": "$.renter.phone_number",
      "content": "A phone number is required to apply.",
      "severity": "recoverable"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

The Agent reads `ucp.capabilities` in the response to learn which extensions
are active on this resource, and stores the session `id` together with the
Provider's origin.

### 4. Update the Session

An update is a **full replacement**: the Agent resends every field it wants
kept, because anything left out is cleared. `listing` is set on create only, so
the update leaves it out. Each update uses a new `Idempotency-Key`, since the
body changed:

<!-- ucp:example schema=application_session op=update direction=request extensions=move,household,rental_history -->
```http
PUT /openrental/application-sessions/ors_7Kq2 HTTP/1.1
Host: api.rentals.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d
Request-Id: 5d6e7f80-91a2-4b3c-9d4e-5f6a7b8c9d0e
Content-Digest: sha-256=:GeROHgY03PV+ehk9t5Y6SE+qabAyoLCbH1seAWiycD8=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:IQRHtM87eF8tXteRW0ynb7HoUACGrDcnFs0E5kiMPA8F4MoymNCiRq5dlPm96imc1B7d0pdvoxNIfVW8jDy/Bw==:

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
  "client_reference": { "id": "maya-4417-main-2b" },
  "move": { "move_in_date": "2027-01-01" },
  "occupants": [{ "id": "occ_1", "role": "primary", "age_group": "adult" }],
  "rental_history": {
    "residences": [
      {
        "address": {
          "address_locality": "Austin",
          "address_region": "TX",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true
      }
    ]
  }
}
```

The Provider answers `200` with the session, now `ready_for_complete`.

### 5. Complete the Session

When the session is `ready_for_complete`, the Agent shows the Renter its
warnings, such as an application fee the Renter will pay after Complete. Once
the Renter approves submission, the Agent completes the session. Complete
carries no body:

```http
POST /openrental/application-sessions/ors_7Kq2/complete HTTP/1.1
Host: api.rentals.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 3c2b1a09-8f7e-4d6c-b5a4-93827160f5e4
Request-Id: 7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:ycTHjkLGctdqLjE+6Jj0kDR/3b0r+PQRU8TcQxPCG5oUDCrq7ufPxnNQaRgHq3gzwYfjHsgkWu2e9ru0aBZkwg==:
```

The Provider submits the application to the Landlord and returns the session as
`completed`, naming the new application. A completed session carries no
`expires_at`. This response is signed, because it records the submission:

<!-- ucp:example schema=application_session direction=response extensions=move,household,rental_history -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b
Content-Digest: sha-256=:BuR2nKqIRlIWirl7vQrF2NOWct4qeiqehYP4FuhI2As=:
Signature-Input: sig1=("@status" "content-digest" "content-type");keyid="rentals-2026-11"
Signature: sig1=:mJz4ZxOlf37v5X/AoTpejR7KHOsZzdA32P6Ft5WT4FEXcO9kaW//086942I7/RxJgGqf26qGjuBSvK/FWhbMvQ==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "completed",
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
  "client_reference": { "id": "maya-4417-main-2b" },
  "move": { "move_in_date": "2027-01-01" },
  "occupants": [{ "id": "occ_1", "role": "primary", "age_group": "adult" }],
  "rental_history": {
    "residences": [
      {
        "address": {
          "address_locality": "Austin",
          "address_region": "TX",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true
      }
    ]
  },
  "application": {
    "id": "ora_9Lm4",
    "permalink_url": "https://rentals.example.com/applications/ora_9Lm4",
    "label": "Application R-20417"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:20:00Z"
}
```

When only the Renter can finish, for example to pay the application fee, the
session is `requires_escalation` with a `continue_url` instead. That is a
**handoff**: the Agent gives the link to the Renter and does nothing on the
page itself. The session becomes `completed` when the Renter finishes there;
the Agent cannot update it meanwhile.

### 6. Receive Webhooks

After completion, the Agent follows the application through webhooks. The
Provider sends the whole application to the `webhook_url` in the Agent profile's `application` config
whenever it changes. The application carries its status, not the Renter's data,
which stays on the session:

<!-- ucp:example schema=application direction=response -->
```http
POST /openrental/webhooks HTTP/1.1
Host: agent.example
Content-Type: application/json
UCP-Agent: profile="https://rentals.example.com/.well-known/ucp"
Webhook-Id: 7c6b5a49-3827-4165-9f4e-3d2c1b0a9f8e
Webhook-Timestamp: 1794945600
Content-Digest: sha-256=:gK1vlhgndkRLHWgk8UUeQrOfmAIC7N4RgISKx4DwiwE=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "content-digest" "content-type" "webhook-id" "webhook-timestamp");created=1794945600;keyid="rentals-2026-11"
Signature: sig1=:2tgSkd5iIx+MxoovwUGk2frj5zzWlkXlGGCFiuryt+QRnKnpEx6y16V+JOnV42RhXr1slKVI3nAxZxLOCQXrAg==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_9Lm4",
  "status": "under_review",
  "application_session_id": "ors_7Kq2",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "permalink_url": "https://rentals.example.com/applications/ora_9Lm4",
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "submitted_at": "2026-11-16T20:20:00Z",
  "created_at": "2026-11-16T20:20:00Z",
  "updated_at": "2026-11-17T20:00:00Z"
}
```

The Agent verifies the signature against the Provider's `/.well-known/ucp`
keys, checks the application came from a session it created there, skips a
`Webhook-Id` it has already handled, keeps the copy with the newest
`updated_at`, and answers a `2xx` quickly. The body is optional; this one
carries the `ucp` envelope:

```json
{ "ucp": { "version": "2026-08-25", "status": "success" } }
```

Because a webhook can still be lost, the Agent also fetches `submitted` and
`under_review` applications about once a day. The full checklist is in
[Signatures and Security](signatures.md#webhook-verification).

## For Provider Developers

### 1. Publish `/.well-known/ucp`

The Provider serves its profile on the origin of its listing pages,
not only on the API host, because Agents start from a listing URL. The profile
lists the `dev.openrental.leasing` service with its REST `endpoint`, each
capability and extension the Provider supports, and its signing keys. Each
extension entry's `extends` lists every capability the extension extends. A
complete profile is on the [Overview](index.md#discovery) page.

### 2. Authenticate Every Request

For each request, the Provider:

1. Parses `UCP-Agent`. A Provider with an allowlist answers a profile that is
   not on it with `403 profile_not_trusted`, without fetching anything.
2. Fetches the Agent profile (cached), without following redirects.
3. Verifies the RFC 9421 signature with the key named by `keyid`, refuses a
   signature whose `created` is more than 300 seconds from its clock, and
   checks `Content-Digest` against the raw body.
4. Checks the `Idempotency-Key` on `POST` and `PUT`: it replays the stored
   response for the same key and body, and refuses the same key with another
   body.

A request that fails any check stores nothing. See
[Signatures and Security](signatures.md), and the [REST Binding](rest.md) for
the status code of each failure.

### 3. Negotiate

The Provider computes the intersection of its profile and the Agent's: shared
capability names, the highest shared exact version, and extensions with at
least one active parent. An extension is active on every active capability it
extends. The result says which fields are active on each resource, and which
capabilities to echo in `ucp.capabilities`.

### 4. Validate and Store

The Provider validates the body against the composed schema: the resource
schema plus every active extension's entry for that resource.

- Unknown top-level fields, and `listing` or `tour_request_id` on a session
  update, are dropped and answered with `field_ignored`.
- Unknown fields inside closed objects are refused with `400 invalid_request`.
- A create or update without a valid `consent` is refused with
  `400 invalid_request`.
- On a session, everything else is stored, and problems are reported as
  `missing` and `invalid` messages. On an inquiry or tour request, a wrong
  optional value is dropped and reported with an `invalid` message, and a
  create without a `renter` the Landlord can reach on a consented channel is
  refused.

A step only the Renter can take, such as an application fee, is a `warning`
before Complete. Only Complete answers `requires_escalation`, and only that
status carries `continue_url`. When a listing becomes unavailable, the Provider
cancels its open sessions and tour requests with a `listing_unavailable`
message, and declines its applications with the same message.

### 5. Complete and Send Webhooks

On complete, the Provider submits the application to the Landlord, creates
the application record, and returns the session as `completed` with
`application.id` and `application.permalink_url`. It signs that response. When
the session has a Renter step, it returns `requires_escalation` with
`continue_url` instead, and completes the session once the Renter finishes.

It then sends a webhook to the Agent's `webhook_url` when the application is
created, on every status change, and on every Landlord conversation entry. Each
webhook is signed, keeps its `Webhook-Id` across retries, and is retried with
backoff until the Agent answers `2xx`, for up to 72 hours. A `404` from the
Agent stops the retries.

## Next Steps

- Read the [Application Session](leasing/application-session/index.md) and
  [Application](leasing/application/index.md) capabilities in full, and the
  [REST Binding](rest.md) for headers, status codes and errors.
- Add [Inquiries](leasing/inquiry/index.md) and
  [Tour Requests](leasing/tour-request/index.md).
- Choose the [extensions](index.md#extensions) the listings need, or define
  new ones with [Provider Extensions](provider-extensions.md).
- Try every case against sample Providers in the [interactive demo](/demo/).
