# OpenRental Protocol Specification

- **Service Name:** `dev.openrental.leasing`
- **Version:** `2026-12-01`
- **Status:** Working Draft
- **Builds on:** [Universal Commerce Protocol (UCP)](#built-on-ucp) `2026-08-25`

## Overarching Guidelines

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**,
**SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** in this
document are to be interpreted as described in
[RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) and
[RFC 8174](https://www.rfc-editor.org/rfc/rfc8174) when, and only when, they
appear in all capitals, as shown here.

Schema notes:

- Dates and times: [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339) unless
  stated otherwise.
- Amounts: integers in the currency's minor units (see [Amounts](#amounts)).
- Paths in messages and policies: [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535)
  JSONPath.

## Overview

The OpenRental Protocol lets software agents act for renters. An Agent sends an
inquiry about a listing, requests a tour, or drafts and submits a rental
application, then follows each one to the Landlord's answer. A listing site
implements the protocol once and accepts requests from any Agent that speaks
it.

### Key Goals

- **Interoperability:** One interface between any renter Agent and any listing
  Provider, so neither side builds a separate integration for each partner.
- **Discovery:** An Agent learns what a Provider supports (inquiries, tours,
  applications, which field groups) from its profile, with no prior setup.
- **Renter control:** Nothing reaches a Landlord without the Renter's approval,
  recorded in `consent` on every request, and only on the contact channels the
  Renter allows.
- **Data minimization:** Objects that carry personal data are closed, and the
  protocol never carries Social Security numbers, dates of birth, credit
  reports, identity documents, bank data or payment credentials.
- **Extensibility:** Providers add their own fields, and the namespace leaves
  room for real estate services beyond leasing.

### High Level Architecture

<!-- include:architecture -->

### Roles and Participants

OpenRental has two kinds of system, the Agent and the Provider, and two kinds of person, the Renter and the Landlord.

#### Agent

Software acting for a Renter. It finds the Provider from a listing URL,
negotiates capabilities, and sends inquiries, tour requests and rental
applications.

- **Responsibilities:** Publishing an Agent profile with its capabilities,
  signing keys and webhook URLs; getting the Renter's approval before every
  request; presenting every message, policy and handoff link to the Renter.
- **Examples:** AI assistants, renter apps, a listing site applying to other
  sites for its own renters.

#### Provider

The listing site, property management system or landlord portal that hosts the
listing.

- **Responsibilities:** Publishing a profile at `/.well-known/ucp`, validating
  requests, delivering them to the Landlord, and reporting every change back
  to the Agent through webhooks.
- **Examples:** Listing sites, property management systems and landlord
  portals. The examples in this specification use three concept listing sites,
  Site A, Site B and Site C. They stand for the leads that large US listing
  sites send today, and they are not real sites.

#### Renter

The person looking for a rental unit: a prospective tenant, an applicant once
applying, and a tenant only after signing a lease. The Renter approves
everything the Agent sends and completes any step only the Renter can take,
such as paying an application fee, at the Provider's `continue_url`.

#### Landlord

The person or company that answers inquiries and decides on tours and rental
applications. The role covers the owner and the property managers and leasing
agents who act for the owner; they call inquiries leads and tours showings. The
Landlord works in the Provider's own interface and never calls the protocol.

### Core Concepts Summary

OpenRental is built from three constructs.

- **Services** group operations for a vertical. OpenRental defines one service,
  `dev.openrental.leasing`. A service is reached through transport bindings;
  version `2026-12-01` defines REST, described by an OpenAPI 3.1 document.
  Model Context Protocol (MCP), Agent2Agent (A2A) and embedded bindings can be
  added later without changing the resources.
- **Capabilities** are the resource types a Provider supports: application
  sessions, applications, inquiries and tour requests (see
  [Capabilities](#capabilities)).
- **Extensions** add field groups to capabilities and are negotiated per
  Provider (see [Extensions](#extensions)). Providers publish their own as
  [Provider Extensions](provider-extensions.md).

Fields are layered by how widely listing sites collect them. The core carries
what the leads of every listing site share: the listing, the Renter's name and
contact details, a message, consent and the Agent's reference. Official
extensions add what more than one listing site collects, such as a move-in
date, and what every US rental application asks for, such as income and
rental history. A field only one Provider collects belongs in that Provider's
own extension (see
[Core, Official and Provider Extensions](provider-extensions.md#core-official-and-provider-extensions)).

OpenRental carries no payments. When a Provider charges an application fee or
needs consent to tenant screening, the Agent hands the Renter off to the
Provider's site through `continue_url`.

## Built on UCP

OpenRental is a vendor service of the
[Universal Commerce Protocol](https://ucp.dev) (UCP) `2026-08-25`. UCP lets any
party define services and capabilities under a domain it controls; OpenRental
defines the `dev.openrental.leasing` service, served from `openrental.dev`. An
Agent that already speaks UCP reuses most of its code, and a listing site that
offers other UCP services declares them in the same `/.well-known/ucp` profile.

### What OpenRental Takes from UCP

OpenRental uses these parts of UCP as UCP defines them.

| Area | What OpenRental uses | UCP section |
|---|---|---|
| Discovery and profiles | Provider and Agent profiles (UCP business and platform profiles), `/.well-known/ucp`, the `UCP-Agent` header, and authority binding of `schema` URLs. | [Profile Structure](https://ucp.dev/2026-08-25/specification/overview/#profile-structure), [Authority Binding](https://ucp.dev/2026-08-25/specification/overview/#authority-binding) |
| Negotiation and intersection | Protocol version selection and the intersection of capabilities and extensions at exact versions. | [Protocol Version](https://ucp.dev/2026-08-25/specification/overview/#protocol-version), [Negotiation Protocol](https://ucp.dev/2026-08-25/specification/overview/#negotiation-protocol), [Intersection Algorithm](https://ucp.dev/2026-08-25/specification/overview/#intersection-algorithm) |
| Extensions | `extends`, extensions with more than one parent, and schema composition. | [Extensions](https://ucp.dev/2026-08-25/specification/overview/#extensions), [Schema Composition](https://ucp.dev/2026-08-25/specification/overview/#schema-composition) |
| Response envelope | The `ucp` object with `version`, `status` and the capabilities active on the resource. | [The `ucp` Protocol Namespace](https://ucp.dev/2026-08-25/specification/overview/#the-ucp-protocol-namespace), [Capability Declaration in Responses](https://ucp.dev/2026-08-25/specification/overview/#capability-declaration-in-responses) |
| Messages and severities | `messages[]` with the types `error`, `warning` and `info`, and the four error severities. | [Error Handling](https://ucp.dev/2026-08-25/specification/overview/#error-handling) |
| Error responses and transport errors | The split between business outcomes and transport errors, the error response body, and the negotiation, signature and protocol error codes. | [Error Handling](https://ucp.dev/2026-08-25/specification/overview/#error-handling), [Error Codes](https://ucp.dev/2026-08-25/specification/overview/#error-codes) |
| Signatures | HTTP Message Signatures (RFC 9421) with keys from the signer's profile, `Content-Digest`, and key rotation. | [Message Signatures](https://ucp.dev/2026-08-25/specification/signatures/) |
| Idempotency | A signed `Idempotency-Key` on every state-changing request. | [Replay Protection](https://ucp.dev/2026-08-25/specification/signatures/#replay-protection) |
| Webhooks | The `webhook_url` in a capability's config in the Agent profile, and signed webhooks. | [Platform Profile](https://ucp.dev/2026-08-25/specification/overview/#platform-profile), [When Signatures Apply](https://ucp.dev/2026-08-25/specification/signatures/#when-signatures-apply) |
| Shared types | Link, policy, amount in minor units, context and signals. | [Overarching Guidelines](https://ucp.dev/2026-08-25/specification/overview/#overarching-guidelines), [Policies](https://ucp.dev/2026-08-25/specification/overview/#policies), [Relationship to `links[]`](https://ucp.dev/2026-08-25/specification/overview/#relationship-to-links), [Signals](https://ucp.dev/2026-08-25/specification/overview/#signals) |

### OpenRental Additions

Each addition is marked "(OpenRental addition)" where it is defined.

- **Leasing resources:** the four [capabilities](#capabilities), the official
  [extensions](#extensions) and [consent](#consent), which names one listing
  and the contact channels the Renter allows. OpenRental does not use the
  `buyer_consent` extension, which records marketing and data-use choices.
- **Closed objects:** objects that carry personal data reject unknown fields
  (see [Validation](#validation)).
- **Signed requests only:** every request is signed, and Providers accept no
  other authentication (see [Request Signing](signatures.md#request-signing)).
- **Signature freshness:** every request and webhook signature carries
  `created`, and verifiers refuse one more than 300 seconds from their clock
  (see [Request Signing](signatures.md#request-signing)).
- **Transport error codes:** codes for invalid requests, idempotency
  conflicts, invalid state, body size and rate limits (see
  [Transport Errors](reference.md#transport-errors)).
- **Provider extension fields:** one `<provider>_<name>` field per extension
  (see [Field Naming](provider-extensions.md#field-naming)).

## Capabilities

A **capability** is a resource type a Provider supports. A Provider **MAY**
offer any subset of the four capabilities. Negotiation tells an Agent which
ones a Provider offers, so there is no error for an unsupported request type.

| Capability | Description | Pages |
|---|---|---|
| `dev.openrental.leasing.application_session` | Draft a rental application and submit it. | [Overview](leasing/application-session/index.md) · [REST](leasing/application-session/rest.md) |
| `dev.openrental.leasing.application` | Follow a submitted rental application to the Landlord's decision to approve or deny it. | [Overview](leasing/application/index.md) · [REST](leasing/application/rest.md) |
| `dev.openrental.leasing.inquiry` | Send an inquiry about a listing. | [Overview](leasing/inquiry/index.md) · [REST](leasing/inquiry/rest.md) |
| `dev.openrental.leasing.tour_request` | Request a tour of a rental unit and follow it until it is confirmed, canceled or completed. | [Overview](leasing/tour-request/index.md) · [REST](leasing/tour-request/rest.md) |

A Provider that offers `application_session` **MUST** also offer
`application`, because every completed session creates an application.

## Extensions

An **extension** is an optional capability that adds fields to one or more
parent capabilities through `extends`. Each official extension adds one group of
fields. Providers declare the extensions they want, and an extension's fields
travel only when both sides declare it.

| Extension | Extends | Adds |
|---|---|---|
| [`dev.openrental.leasing.move`](leasing/extensions/move.md) | application_session, tour_request, inquiry | `move`: the Renter's desired move-in date. |
| [`dev.openrental.leasing.household`](leasing/extensions/household.md) | application_session | `occupants[]` by role and as adult or minor, `occupant_count` and `pets[]`. |
| [`dev.openrental.leasing.financials`](leasing/extensions/financials.md) | application_session | `financials`: self-reported gross income, other income and credit score range. |
| [`dev.openrental.leasing.employment`](leasing/extensions/employment.md) | application_session | `employment`: status, employer, job title, start date. |
| [`dev.openrental.leasing.rental_history`](leasing/extensions/rental-history.md) | application_session | `rental_history`: current and previous residences, with dates, monthly rent and whether the landlord may be contacted. |
| [`dev.openrental.leasing.vehicles`](leasing/extensions/vehicles.md) | application_session | `vehicles[]`: vehicles the household will park at the property. |
| [`dev.openrental.leasing.conversation`](leasing/extensions/conversation.md) | inquiry, tour_request, application | `conversation`: replies between the Landlord and the Renter. |
| [`dev.openrental.leasing.tour_booking`](leasing/extensions/tour-booking.md) | tour_request | `tour_booking`: time windows the Renter approved, inside which the Provider may book the tour. |

Only `move`, `conversation` and `tour_booking` reach inquiries and tour
requests; the others cover the sections of a rental application. Providers add
fields of their own through [Provider Extensions](provider-extensions.md), such
as the lead details that only the concept listing site Site A collects.

## Discovery

A Provider publishes its profile at `/.well-known/ucp` on the
origin of its listing pages. The profile lists the `dev.openrental.leasing`
service, the capabilities and extensions the Provider offers, and its signing
keys.

- An Agent finds the Provider from the listing URL the Renter gave it: the
  URL's origin, then `/.well-known/ucp`.
- Agents **MUST** first follow redirects from that URL, such as a short link or
  a tracking link, to the final page. They use that page's origin for
  discovery and that page's URL as `listing.url` (OpenRental addition).
- When there is no profile, or it lists no OpenRental capability, the Agent
  **MUST NOT** send OpenRental requests and **SHOULD** send the Renter to the
  listing page instead.
- Agents **MUST** reject an entry whose `schema` URL host does not match the
  authority of its name. For
  `dev.openrental.leasing.*` that host is `openrental.dev`.

While this version is a Working Draft, a Provider does not publish it in a
public profile (see [Maturity](versioning.md#maturity)); the following example
shows the profile format. A Provider that offers every capability and
extension has this profile:

<!-- ucp:example schema=ucp:profile def=business_schema -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.openrental.leasing": [
        {
          "version": "2026-12-01",
          "transport": "rest",
          "endpoint": "https://api.rentals.example.com/openrental",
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
          "schema": "https://openrental.dev/schemas/2026-12-01/application.json"
        }
      ],
      "dev.openrental.leasing.inquiry": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/inquiry/",
          "schema": "https://openrental.dev/schemas/2026-12-01/inquiry.json"
        }
      ],
      "dev.openrental.leasing.tour_request": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/tour-request/",
          "schema": "https://openrental.dev/schemas/2026-12-01/tour_request.json"
        }
      ],
      "dev.openrental.leasing.move": [
        {
          "version": "2026-12-01",
          "extends": [
            "dev.openrental.leasing.application_session",
            "dev.openrental.leasing.tour_request",
            "dev.openrental.leasing.inquiry"
          ],
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json"
        }
      ],
      "dev.openrental.leasing.household": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "schema": "https://openrental.dev/schemas/2026-12-01/household.json"
        }
      ],
      "dev.openrental.leasing.financials": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "schema": "https://openrental.dev/schemas/2026-12-01/financials.json"
        }
      ],
      "dev.openrental.leasing.employment": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "schema": "https://openrental.dev/schemas/2026-12-01/employment.json"
        }
      ],
      "dev.openrental.leasing.rental_history": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "schema": "https://openrental.dev/schemas/2026-12-01/rental_history.json"
        }
      ],
      "dev.openrental.leasing.vehicles": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "schema": "https://openrental.dev/schemas/2026-12-01/vehicles.json"
        }
      ],
      "dev.openrental.leasing.tour_booking": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.tour_request",
          "schema": "https://openrental.dev/schemas/2026-12-01/tour_booking.json"
        }
      ],
      "dev.openrental.leasing.conversation": [
        {
          "version": "2026-12-01",
          "extends": [
            "dev.openrental.leasing.inquiry",
            "dev.openrental.leasing.tour_request",
            "dev.openrental.leasing.application"
          ],
          "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json"
        }
      ]
    },
    "payment_handlers": {}
  },
  "keys": [
    {
      "kid": "rentals-2026-11",
      "kty": "EC",
      "crv": "P-256",
      "x": "WbbaSStuffpBQ0aXhLcYaGULO-jC6NWT4F6OBi9fTfo",
      "y": "QnFJ9NpKZoz7tQpxdZ3ec1GgO1TWrwV1A0R3nGqtvFk",
      "use": "sig",
      "alg": "ES256"
    }
  ]
}
```

The Agent publishes its own profile and names it in the `UCP-Agent` header of
every request. The profile lists the capabilities and extensions the Agent
supports, its signing keys, and the `webhook_url` where each capability's
events go:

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
      "dev.openrental.leasing.household": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/household/",
          "schema": "https://openrental.dev/schemas/2026-12-01/household.json"
        }
      ],
      "dev.openrental.leasing.financials": [
        {
          "version": "2026-12-01",
          "extends": "dev.openrental.leasing.application_session",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/financials/",
          "schema": "https://openrental.dev/schemas/2026-12-01/financials.json"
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

OpenRental never carries payments, so `payment_handlers` is empty in both
profiles.

## Negotiation

On every request the Provider reads the Agent profile
named in `UCP-Agent` and computes which capabilities and extensions are active.

- Agents **SHOULD** compute the same [intersection](#intersection) from the
  Provider's `/.well-known/ucp` before Create, so they know which extensions
  are active before they send any data.
- A resource keeps the active extensions computed when it was created. A later
  change to either profile does not change them, and Providers validate every
  later request on the resource against them. An application keeps those of
  the session it was completed from.
- Providers **MUST** send each webhook to the `webhook_url` in the Agent
  profile as it is when the webhook is delivered, not as it was when the
  resource was created.

### Protocol Version

The protocol version is `ucp.version`, `2026-08-25` for this OpenRental
version. A Provider that supports older protocol versions lists them in
`supported_versions`, each mapped to a complete profile for that version. An
Agent whose protocol version the Provider does not support receives
`422 version_unsupported`. See [Versioning](versioning.md).

### Intersection

The Provider computes the **intersection**:

1. Keep each Provider capability that the Agent profile also lists by name.
2. For each, keep the highest version present in both arrays. Versions match
   only exactly. A capability with no shared version is dropped.
3. Drop each extension none of whose `extends` parents remain.
4. Repeat step 3 until nothing more is dropped.

When no capability needed for the operation remains, the Provider returns an
error response with `capabilities_incompatible` (see
[Reference](reference.md#business-outcomes-and-transport-errors)).

### Active Extensions

An extension entry's `extends` lists the capabilities the extension extends, as
described in [Extensions](https://ucp.dev/2026-08-25/specification/overview/#extensions)
in the UCP specification. An extension is an **active extension** on a resource
when the resource's capability is active and the extension extends it. A
Provider that declares `move`, for example, takes the move-in date on
application sessions, tour requests and inquiries alike.

Agents **MUST** read `ucp.capabilities` in each response to learn which
extensions are active on that resource, and **SHOULD NOT** send fields of an
extension that is not active on it. A field of an extension that is not active
is dropped with a `field_ignored` message.

### Capabilities in Responses

Providers **MUST** list in the `ucp.capabilities` of every response and webhook
the resource's own capability and the extensions active on that resource, and
nothing else. An inquiry response, for example, never lists `financials`, which
does not extend inquiries.

## Envelope

Every response and webhook body carries a `ucp` object, the
[response envelope](reference.md#response-envelope):

<!-- ucp:example schema=ucp:ucp def=base -->
```json
{
  "version": "2026-08-25",
  "status": "success",
  "capabilities": {
    "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
    "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
  }
}
```

- `status` is `success` when the body carries the resource and `error` when it
  carries only error information.
- Consumers **MUST** ignore members of `ucp` they do not recognize.
- Extensions **MUST NOT** define data inside `ucp`, and **MUST NOT** redefine
  `ucp` or any core field.

## Amounts

Every amount in OpenRental, in core fields and in every official or provider
extension, **MUST** be an integer in the currency's minor units per ISO 4217,
next to an ISO 4217 `currency` code. `9600000` with `USD` is $96,000.00. This
holds for self-reported figures such as income too, so an Agent never checks
units field by field. Adapters convert whole-unit sources by the currency's
ISO 4217 minor unit, for example multiplying US dollars by 100.

## Consent

**Consent** is the Renter's approval to share a resource's data with one
listing, together with the channels the Provider may use to contact the Renter.

- Agents **MUST** send `consent` on every create and update of an inquiry, tour
  request or application session.
- Providers **MUST** refuse a create or update without a valid `consent` with
  `400 invalid_request`, and store nothing. A valid `consent` passes the
  [Consent](reference.md#consent) schema.
- `consent.statement` **MUST** be the text the Renter approved, and
  `consent.granted_at` the time of approval.
- Providers **MUST NOT** contact the Renter on a channel whose
  `consent.contact` flag is `false`. An application is covered by the
  `consent` of the session it was completed from.
- Consent for one resource never covers another. A session created from a tour
  request carries its own `consent`.

Consent is an OpenRental core field. See [Consent](reference.md#consent) for
the fields.

### Renter Contact

An inquiry or tour request reaches the Landlord only with a way to reply, so
its create carries `renter` with `first_name` and a contact the consent allows:
an `email` with `consent.contact.email` set to `true`, or a `phone_number` with
`consent.contact.sms` or `consent.contact.calls` set to `true`.

- Agents **MUST** send such a `renter` on every Create Inquiry and Create Tour
  Request.
- Providers **MUST** refuse a create without one with an error response, and
  send nothing to the Landlord. The message is `missing` on the absent field,
  such as `$.renter.first_name`, or `invalid` on `$.consent.contact` when the
  consent allows no channel for the contact fields sent.

## Validation

The top level of every resource is open, so a newer extension never breaks an
older Provider. Objects that carry personal data are closed (OpenRental
addition); the [Reference](reference.md#validation) page lists them.

- A top-level field that is neither core nor from an active extension is
  dropped, never stored, and answered with an `info` message `field_ignored`.
  So is a create-only field, such as an application session's `listing`, sent
  on an update.
- An unknown field inside a closed object, or a value of the wrong type
  anywhere, is `400 invalid_request`, and nothing is stored.
- A create or update without a valid `consent` is `400 invalid_request`, and
  nothing is stored.
- A well-formed body with wrong values is processed and answered with
  `missing` and `invalid` messages. A session stores a wrong value and stays
  `incomplete` until it is fixed. An inquiry or tour request cannot be fixed
  after it is created, so its create is refused when a field it needs is
  `missing` or `invalid`, and any other wrong value is dropped with an
  `invalid` warning.

Providers **MUST NOT** store a field they drop or any part of a request they
refuse. The full order is on the [Reference](reference.md#validation) page.

## Continue URL

A **handoff** sends the Renter from the Agent to the Provider's own site to do
something the protocol does not carry: pay an application fee, consent to
tenant screening, or supply data the Agent cannot send. `continue_url` is the
page for it.

- Providers **MUST** return `continue_url` when a session's `status` is
  `requires_escalation`, and **MUST NOT** return it on a session with any
  other `status`.
- Only Complete Application Session leads to `requires_escalation`. Before
  Complete, the Provider announces such a step as a `warning`, so the Renter
  knows about it before approving submission.
- `continue_url` **MUST** be an absolute `https` URL on the Provider's site.
- Agents **MUST** give `continue_url` only to the Renter, and **MUST NOT** open
  it on the Renter's behalf to act there.
- Error responses **SHOULD** carry `continue_url` when a page can help the
  Renter, such as the listing page. Transport errors **MAY** carry it.

## Policies and Links

Every resource carries `links[]`, which **MUST** include `terms_of_service` and
`privacy_policy`. Application sessions also carry
`policies[]`, [Policy](reference.md#policy) objects with OpenRental's well-known types for rental
criteria, tenant screening and the fair housing notice. A policy the Renter must see
is paired with a `warning` message with `presentation: "disclosure"`.

## Context and Signals

Creates and updates **MAY** carry `context` and `signals`.

- `context` holds provisional, non-identifying hints such as `language` or
  `address_region`. Providers **MAY** use it to localize content and **MUST
  NOT** treat it as the Renter's statements.
- `signals` holds values the Agent observed directly, such as
  `dev.ucp.buyer_ip` (the Renter's IP address). Signal keys use reverse-domain names, and values
  **MUST NOT** be claims the Renter made.
- A Provider **MAY** ask for a signal with a `signal` message whose `path`
  names it.

Data the Renter states, such as income or move-in date, travels in core fields
and extensions, never in `context` or `signals`.

## Messages and Errors

Responses report problems in `messages[]`, using the [message](reference.md#messages)
types and severities. A **business outcome** is a processed request returned with HTTP
`200` or `201` and the `ucp` envelope; a **transport error** is a non-2xx
response with a `code` and `content`. Agents **MUST** check `ucp.status` and
`messages[]` before reading resource data. The [Reference](reference.md) page
lists every code.

## Webhooks

Providers notify Agents of changes by sending the whole resource, a
**current-state snapshot**, to the `webhook_url` in the Agent profile's config
for the capability. Webhooks are signed and deduplicated by `Webhook-Id`. See
[Signatures and Security](signatures.md#webhooks).

## Transports

This version defines one transport binding, REST. The
[REST Binding](rest.md) page holds the rules every capability shares, each
capability's REST page lists its operations, and the OpenAPI document
[`rest.openapi.json`](https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json)
describes them. Model Context Protocol (MCP),
Agent2Agent (A2A) and embedded bindings are not defined in this version; the
schemas are transport-neutral so they can be added as bindings later.

## Security

Every request and webhook is signed with HTTP Message Signatures (RFC 9421)
using keys from the sender's profile and a `created` time within 300 seconds
of the verifier's clock, carries a `Content-Digest`, and every state-changing request
carries an `Idempotency-Key`. See
[Signatures and Security](signatures.md).

The protocol never carries Social Security numbers, dates of birth, credit
reports, identity documents, bank data or payment credentials. Tenant screening
and fee payments happen on the Provider's site through a handoff.
