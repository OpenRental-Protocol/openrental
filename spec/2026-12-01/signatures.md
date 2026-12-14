# Signatures and Security

This page defines how OpenRental messages are authenticated, kept intact and
protected against replay. Messages are signed as described in
[Message Signatures](https://ucp.dev/2026-08-25/specification/signatures/) in the Universal Commerce Protocol (UCP)
specification; additions are marked "(OpenRental addition)".

## Overview

OpenRental requests carry a Renter's personal data to a Provider the Agent may
never have dealt with before. Every request and every webhook is therefore signed,
with keys the sender publishes in its profile.

| Layer | Mechanism | Protects against |
|---|---|---|
| Transport | HTTPS | Eavesdropping and tampering in transit. |
| Identity | `UCP-Agent` header and the signer's profile `keys` | Impersonation. |
| Signature | HTTP Message Signatures (RFC 9421) with a `created` time | Tampering, replay to another host, path or method, and replay more than 300 seconds later. |
| Body | `Content-Digest` (RFC 9530) | A body swapped under a valid signature. |
| Idempotency | `Idempotency-Key` and webhook `Webhook-Id` | Duplicate side effects and replay. |

## Transport Security

- All OpenRental traffic **MUST** use HTTPS.
- Implementations **MUST** use Transport Layer Security (TLS) 1.3 or later.
- Proxies, API gateways and other intermediaries **MUST NOT** re-serialize JSON
  bodies, because `Content-Digest` is computed over the raw bytes.

## Identity

The **`UCP-Agent`** header names the sender's profile, as an RFC 8941
Dictionary with a `profile` key:

```text
UCP-Agent: profile="https://agent.example/.well-known/ucp"
```

- Agents **MUST** send `UCP-Agent` on every request. The value is the URL of
  the Agent profile.
- Providers **MUST** send `UCP-Agent` on every webhook. The value is the
  Provider's `/.well-known/ucp` URL.
- The `profile` URL **MUST** be `https`. A missing or malformed URL is
  `400 invalid_profile_url`.
- Verifiers fetch the profile, cache it according to its HTTP cache headers,
  and **MUST NOT** follow redirects. A profile that cannot be fetched is
  `424 profile_unreachable`; one that is not valid JSON or violates the
  profile schema is `422 profile_malformed`.

### Keys

Each party publishes its public signing keys in the `keys` array of its profile,
as an RFC 7517 JSON Web Key (JWK) Set.

- Profiles **MUST NOT** contain private key material.
- Verifiers select a key by `kid`.
- Verifiers **MUST NOT** reject a key set because it contains a key whose type
  or curve they do not support; they skip that key.
- Examples in this specification use EC P-256 keys:

```json
{
  "kid": "agent-2026-11",
  "kty": "EC",
  "crv": "P-256",
  "x": "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
  "y": "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
  "use": "sig",
  "alg": "ES256"
}
```

### Key Rotation

A key is rotated in four steps:

1. Publish the new key in `keys` beside the old one.
2. Start signing with the new key.
3. Keep the old key in `keys` for at least 7 days after the new key is in use, so verifiers that cached the profile still find it.
4. Remove the old key. Until then it continues to verify.

Operators **SHOULD** rotate keys every 90 days. A compromised key is removed
from `keys` at once, and verifiers then reject every signature made with it.

## Signature Algorithms

| Family | JWK `kty` / `crv` | Algorithm | Requirement |
|---|---|---|---|
| ECDSA P-256 | `EC` / `P-256` | `ES256` | Every implementation **MUST** verify it. |
| ECDSA P-384 | `EC` / `P-384` | `ES384` | A verifier **MAY** support it. |
| EdDSA | `OKP` / `Ed25519` | `EdDSA` | A verifier **MAY** support it. |

- Signers **SHOULD** use `ES256` unless every verifier of the signature
  supports another algorithm.
- The verifier derives the algorithm from the key's `kty` and `crv`.
  `Signature-Input` **MUST NOT** carry an `alg` parameter.
- ECDSA signatures **MUST** use the fixed-width raw `r||s` encoding of
  RFC 9421 §3.3.1, not ASN.1/DER: 64 bytes for P-256.
- EdDSA signatures **MUST** use the 64-byte encoding of RFC 8032.
- A signature whose key uses an unsupported algorithm is
  `400 algorithm_unsupported`.

## Request Signing

Agents **MUST** sign every request with a key from the Agent profile (OpenRental
addition). A signature is the only accepted proof of identity, because
Providers often have no prior relationship with an Agent.

**Signed components:**

| Component | Required | Description |
|---|---|---|
| `@method` | **Yes** | HTTP method. |
| `@authority` | **Yes** | Target host. Prevents relaying a request to another Provider. |
| `@path` | **Yes** | Request path. |
| `@query` | When present | Query string. |
| `ucp-agent` | **Yes** | Binds the signature to the Agent profile. |
| `idempotency-key` | With `Idempotency-Key` (every `POST` and `PUT`) | Binds the key, so a replay cannot change it. |
| `content-digest` | With a body | Binds the body. |
| `content-type` | With a body | Binds the media type. |

- `Signature-Input` carries `keyid`. The examples use the label `sig1`.
- `Signature-Input` **MUST** carry the `created` parameter: the signing time as
  Unix seconds (OpenRental addition).
- Verifiers **MUST** refuse a signature whose `created` is absent or more than
  300 seconds before or after their own clock with `401 signature_invalid`.
  This stops a captured request, such as a signed `GET`, from being replayed
  later. [Idempotency](#idempotency) covers replays inside the window.
- Providers **MUST** verify the signature before parsing the body.
- Providers **MUST** refuse a signature that does not cover every required
  component with `401 signature_invalid`.
- An unsigned request is `401 signature_missing`, a failed verification is
  `401 signature_invalid`, and an unknown `keyid` is `401 key_not_found`.
- A request that fails verification stores nothing and does not reserve its
  `Idempotency-Key`.

The examples on this page show headers only; signature values are
placeholders.

For example:

```http
POST /openrental/application-sessions HTTP/1.1
Host: api.rentals.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 6f1d2c8e-4b7a-4f0e-9a51-2c3d4e5f6a7b
Request-Id: 0b9c8d7e-6f5a-4b3c-8d2e-1f0a9b8c7d6e
Content-Digest: sha-256=:X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:2tgSkd5iIx+MxoovwUGk2frj5zzWlkXlGGCFiuryt+QRnKnpEx6y16V+JOnV42RhXr1slKVI3nAxZxLOCQXrAg==:
```

A `GET` has no body and no idempotency key:

```http
GET /openrental/application-sessions/ors_7Kq2 HTTP/1.1
Host: api.rentals.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Request-Id: 2c4e6a8b-0d1f-4a3b-9c5d-7e9f1a2b3c4d
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:Ab1uMRYuzITZk6KlMxw2uZDIlZnWNCbL+RFRJdukxO8KIQ7YUl8Ccphb1Y0o6sOPTDNo1fDotHhUK4vup0eqVw==:
```

## Response Signing

Response signatures cover `@status` in place of `@method`, and are made with a
key from the Provider's `/.well-known/ucp`.

| Component | Required | Description |
|---|---|---|
| `@status` | **Yes** | HTTP status code. |
| `content-digest` | With a body | Binds the body. |
| `content-type` | With a body | Binds the media type. |

- Providers **SHOULD** sign responses to Complete Application Session, because
  they record that an application was submitted.
- Signatures are **OPTIONAL** on other responses and on error responses.
- Agents that receive a signed response **SHOULD** verify it and keep it as
  evidence of what the Provider accepted.

## Content Digest

**`Content-Digest`** binds a body to its signature without JSON
canonicalization (RFC 9530).

- Every signed request, response and webhook with a body **MUST** carry
  `Content-Digest` with the `sha-256` algorithm over the raw body bytes.
- A digest that does not match the body is `400 digest_mismatch`.

```text
Content-Digest: sha-256=:X48E9qOokqqrvdts8nOJRJN3OWDUoyWxBf7kbu9DBPE=:
```

## Idempotency

An **idempotency key** makes a state-changing request safe to retry: a repeat
returns the first result instead of acting twice. Because the key is a signed
component, it also stops a captured request from being replayed within the
signature's 300-second window.

| Requirement | Value |
|---|---|
| Scope | Every `POST` and `PUT`. A missing key is `400 invalid_request` (OpenRental addition). |
| Entropy | At least 128 bits, such as a UUID v4. |
| Length | At most 255 characters. A longer key is `400 invalid_request` (OpenRental addition). |
| Uniqueness | Per Agent profile and endpoint. |
| Retention | At least 24 hours; 48 hours recommended. |
| Payload match | SHA-256 of the raw body bytes, the same value as `Content-Digest`. |
| Duplicate, same body | Return the stored response with `Idempotent-Replayed: true` (header is an OpenRental addition). Do not act again. |
| Duplicate, different body | `409 idempotency_conflict`. Do not act. |
| Duplicate, first still running | `409 idempotency_in_progress` with `Retry-After` (OpenRental addition). |
| `5xx` result | Not stored, so the Agent can retry with the same key (OpenRental addition). |
| Storage failure | Fail closed with `503`. |

- Agents **MUST** generate a new key whenever the body changes.
- Agents **MUST NOT** reuse a key except to resend an identical request whose
  outcome they do not know.
- Agents **SHOULD** store the key with the request before sending it, so a
  resend after a restart carries the same key.
- Providers **MUST** compare the payload digest on every duplicate key.

A resend is signed again, with a new `created`, and keeps the same key and
body. `client_reference` does not guard against duplicates. Providers only echo it back.

## Request-Id

**`Request-Id`** identifies one HTTP exchange for tracing.

- Agents **MUST** send a `Request-Id` on every request, as a UUID.
- Providers **MUST** echo it in the response.
- Providers **SHOULD** send a fresh `Request-Id` on every webhook delivery
  attempt.

`Request-Id` is not an idempotency key: a retry carries a new `Request-Id` and
the same `Idempotency-Key`.

## Allowlists

A Provider **MAY** accept requests only from Agent profiles it lists, for
example during a pilot. It then refuses every other profile with
`403 profile_not_trusted` without fetching it. This keeps an unknown party from
making the Provider fetch arbitrary URLs.

Verifiers that fetch a profile, a schema or any other URL from discovery
**MUST** guard the resolved address against requests to private, loopback or
cloud-metadata addresses.

## Webhooks

A **webhook** is a request the Provider sends to the Agent when a resource
changes. Its body is the whole resource with its `ucp` envelope: a
current-state snapshot.

### Delivery

- Providers **MUST** send webhooks only to the `webhook_url` in the Agent
  profile's config for the capability, never to a URL taken from a request.
- Providers **MUST** send a webhook for the events each capability lists:
  [Application](leasing/application/index.md#events),
  [Tour Request](leasing/tour-request/index.md#events) and, when
  [Conversation](leasing/extensions/conversation.md) is active,
  [Inquiry](leasing/inquiry/index.md#events).
- The resource type follows from the capability whose `webhook_url` received
  the webhook and from the root capability in `ucp.capabilities`.
- Delivery is at least once. Any `2xx` answer acknowledges a delivery.
- Providers **MUST** retry a delivery that receives neither a `2xx` nor a
  `404`, with backoff, keeping the same `Webhook-Id`. Each attempt is signed
  again with a new `created`.
- Providers **MUST NOT** retry a delivery answered `404` (OpenRental addition).
  The Agent does not know the resource, so a retry cannot succeed.
- Providers **MUST** stop retrying 72 hours after the first attempt
  (OpenRental addition).

### Webhook Headers

Headers follow [Standard Webhooks](https://www.standardwebhooks.com/), except
signing, which follows RFC 9421.

| Header | Required | Description |
|---|---|---|
| `Webhook-Id` | **Yes** | Unique event identifier, such as a UUID, stable across retries. |
| `Webhook-Timestamp` | **Yes** | When the event occurred, as Unix seconds. |
| `UCP-Agent` | **Yes** | The Provider's `/.well-known/ucp` URL. |
| `Content-Type` | **Yes** | `application/json`. |
| `Content-Digest` | **Yes** | `sha-256` digest of the raw body. |
| `Signature-Input` | **Yes** | Signed components, `created` and `keyid`. |
| `Signature` | **Yes** | The signature value. |
| `Request-Id` | Recommended | A UUID for this delivery attempt. |

### Webhook Signing

Webhooks **MUST** be signed with a key from the Provider's `/.well-known/ucp`.
The signature covers `@method`, `@authority`, `@path`, `ucp-agent`,
`content-digest`, `content-type`, `webhook-id` and `webhook-timestamp`, and
carries `created`. `Webhook-Id` takes the place of `Idempotency-Key`, which
webhooks do not carry.

```http
POST /openrental/webhooks HTTP/1.1
Host: agent.example
Content-Type: application/json
UCP-Agent: profile="https://rentals.example.com/.well-known/ucp"
Webhook-Id: 7c6b5a49-3827-4165-9f4e-3d2c1b0a9f8e
Webhook-Timestamp: 1794945600
Content-Digest: sha-256=:Y5fK8nLmPqRsT3vWxYzAbCdEfGhIjKlMnOpQrStUvWo=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "content-digest" "content-type" "webhook-id" "webhook-timestamp");created=1794945600;keyid="rentals-2026-11"
Signature: sig1=:3t/PBqauCuHWUW/8Y3aIozD57ffo1aoxvRzTgzZ+TbW4KaKdyJV3ZTjqwe8p+JbX3sSoMAlKdX/bYbezTH6qoA==:
```

### Webhook Verification

Agents **MUST** perform these checks, in order, before acting on a webhook:

1. The `UCP-Agent` profile URL **MUST** be the `/.well-known/ucp` of the
   Provider the Agent sent the resource to.
2. The signature **MUST** verify against a key in that profile, cover the
   components above, and carry a `created` within 300 seconds of the Agent's
   clock. A failure is answered `401` and changes nothing.
3. `Content-Digest` **MUST** match the body.
4. The resource **MUST** be one the Agent created at that Provider; an
   application **MUST** come from a session the Agent created there. A tour
   request the Provider created is accepted only when its `application_id`
   names one of the Agent's applications there. A failure is answered `404`
   and changes nothing.
5. A `Webhook-Id` the Agent has already processed is acknowledged without
   acting again.
6. The Agent applies the body only when its `updated_at` is newer than its
   stored copy, so a late retry never overwrites newer state.

`Webhook-Timestamp` is the event time and does not change on retry; Agents
**MUST NOT** reject a webhook only because its event is old. A late retry
passes the freshness check because it is signed again when sent.

### Acknowledgement

Agents **SHOULD** answer within a few seconds and do slow work afterwards.

- Agents **MUST** acknowledge a verified webhook with a `2xx` status. The body
  is optional and **MAY** carry the `ucp` envelope.
- Agents **MUST** answer a webhook whose signature fails with `401`. The
  Provider retries it, because the cause can be key rotation or clock skew.
- Agents **MUST** answer a webhook rejected at step 4 of
  [Webhook Verification](#webhook-verification) with `404`. The Provider does
  not retry it.

For example, an acknowledgement body:

```json
{ "ucp": { "version": "2026-08-25", "status": "success" } }
```

Agents **SHOULD** also fetch each resource that is not yet in a final status
about once a day, because a webhook delivery can still be lost.

## Error Codes

| Code | HTTP | Description |
|---|---|---|
| `invalid_profile_url` | 400 | The `UCP-Agent` profile URL is missing, malformed or not `https`. |
| `digest_mismatch` | 400 | `Content-Digest` does not match the raw body. |
| `algorithm_unsupported` | 400 | The verifier does not support the key's algorithm. |
| `invalid_request` | 400 | A required header such as `Idempotency-Key` is missing or too long (OpenRental addition). |
| `signature_missing` | 401 | `Signature` or `Signature-Input` is absent. |
| `signature_invalid` | 401 | Verification failed, a required component is not covered, or `created` is absent or more than 300 seconds from the verifier's clock. |
| `key_not_found` | 401 | The `keyid` is not in the signer's `keys`. |
| `profile_not_trusted` | 403 | The Agent profile is not on the Provider's allowlist. |
| `idempotency_conflict` | 409 | The key was used with a different body (OpenRental addition). |
| `idempotency_in_progress` | 409 | The first request with this key is still running (OpenRental addition). |
| `profile_malformed` | 422 | The profile is not valid JSON or violates the profile schema. |
| `profile_unreachable` | 424 | The profile could not be fetched. |

`401` responses carry `WWW-Authenticate`. The [Reference](reference.md#transport-errors)
lists every transport error code.

```json
{
  "code": "signature_invalid",
  "content": "Request signature verification failed for keyid agent-2026-11."
}
```

## References

- [RFC 7517](https://www.rfc-editor.org/rfc/rfc7517): JSON Web Key (JWK)
- [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032): Edwards-Curve Digital Signature Algorithm (EdDSA)
- [RFC 8941](https://www.rfc-editor.org/rfc/rfc8941): Structured Field Values for HTTP
- [RFC 9421](https://www.rfc-editor.org/rfc/rfc9421): HTTP Message Signatures
- [RFC 9530](https://www.rfc-editor.org/rfc/rfc9530): Digest Fields
- [Standard Webhooks](https://www.standardwebhooks.com/)
- [UCP Message Signatures](https://ucp.dev/2026-08-25/specification/signatures/)
