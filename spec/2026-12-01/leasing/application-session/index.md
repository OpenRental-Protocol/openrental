# Application Session Capability

- **Capability Name:** `dev.openrental.leasing.application_session`

## Overview

The Application Session capability lets an Agent draft a rental application for
one listing and submit it to the Provider on the Renter's behalf. The Agent
creates and updates a session until the Provider reports it
`ready_for_complete`, and completing it creates an
[Application](../application/index.md).

A Provider that offers this capability also offers
`dev.openrental.leasing.application`, because every completed session creates an
application the Agent then follows (see [Capabilities](../../index.md#capabilities)). The protocol never carries payments, tenant
screening results or identity documents; when a step needs them, the Provider
hands the Renter off to its own site.

### Session and Application

A session is the draft the Agent builds; an application is what the Landlord
receives once the Agent completes it.

| | Application Session | Application |
| :--- | :--- | :--- |
| Purpose | Build and check the application before it is sent. | The submitted application, through the Landlord's decision. |
| Who changes it | The Agent: Create, Update (full replacement), Complete, Cancel. | The Landlord, through the Provider's status changes. The Agent can only Withdraw it or add a conversation entry. |
| Statuses | `incomplete` or `ready_for_complete` while the Agent builds it; after Complete, `complete_in_progress`, `requires_escalation` or `completed`; `canceled`. | `submitted`, `under_review`, `approved` or `declined`; `withdrawn` by the Agent. |
| Lifetime | Minutes to hours; `expires_at` defaults to 6 hours after the last update. | Days to weeks. |
| Feedback | `messages` in each response, such as a `missing` error or a `fee_required` warning. | Webhooks to the Agent on every change. |
| After the end | A completed session cannot change; its `application` holds `id` and `permalink_url`. | `application_session_id` points back to the session. |

The two are separate resources because their lifecycles differ. A session is an
exchange: the Provider reports a missing field and the Agent resends it. An
application waits on a person's decision, which can take days. Completing the
session is the moment the Renter's data reaches the Landlord, so an unfinished or
canceled session is never shown to the Landlord.

### Flow Overview

```mermaid
sequenceDiagram
    participant R as Renter
    participant A as Agent
    participant P as Provider
    R->>A: Approves the data and the consent statement
    A->>P: Create Application Session
    P-->>A: Session (incomplete, messages)
    A->>P: Update Application Session (full replacement)
    P-->>A: Session (ready_for_complete)
    R->>A: Approves submission
    A->>P: Complete Application Session
    alt Provider can submit
        P-->>A: Session (completed, application)
    else Only the Renter can finish
        P-->>A: Session (requires_escalation, continue_url)
        A->>R: Shares continue_url
        R->>P: Finishes on the Provider's site
    end
    P->>A: Application event (webhook)
```

1. The Agent shows the Renter the data it will send and the consent statement,
   and records the Renter's approval.
2. The Agent creates a session for the listing. The Provider returns the session
   with a `status` and `messages[]` saying what is still needed, including
   warnings about steps only the Renter can take after Complete.
3. The Agent resolves `recoverable` messages with Update Application Session,
   resending the whole session each time.
4. When the session is `ready_for_complete`, the Agent shows the Renter its
   warnings, and once the Renter approves submission it calls Complete
   Application Session.
5. The Provider submits the application to the Landlord and returns the session
   as `completed`, or returns `requires_escalation` with a `continue_url` when
   only the Renter can finish (for example, pay the application fee).
6. From then on the Agent follows the application through the
   [Application](../application/index.md) capability, mostly through events.

### Consent

Every create and update of a session carries `consent`, under the rules in
[Consent](../../index.md#consent). Consent given for a
[Tour Request](../tour-request/index.md) or an [Inquiry](../inquiry/index.md)
never covers an application, so a session created from a tour request carries
its own `consent`.

For example, a Renter who agrees to email and text messages but not calls:

```json
{
  "granted_at": "2026-11-16T19:58:02Z",
  "statement": "Share my rental profile with this listing so I can apply.",
  "contact": { "email": true, "sms": true, "calls": false }
}
```

### Client Reference

**`client_reference`** is the Agent's own reference for the request. The
Provider echoes it back on the session, as
[Client Reference](../../reference.md#client-reference) describes.

### Prefill From a Tour Request

An Agent that already asked for a tour at this Provider can start the
application from it. The Agent sends `tour_request_id` with the create, plus
`consent` and anything new.

A tour request carries only the core fields, the
[Move](../extensions/move.md) extension and provider extensions, so it can
prefill little more than the Renter's contact details and move-in date. The
application data that only sessions carry, such as household, financials,
employment, rental history and vehicles, comes with the create.

- The Provider **MUST** check that the tour request was created by this Agent
  and is for the same listing. Otherwise it drops `tour_request_id`, neither
  stores nor echoes it, prefills nothing, and answers with an `invalid`
  `warning` on `$.tour_request_id`. The session is still created. A
  `tour_request_id` cannot be fixed by an update, so a `recoverable` error
  would leave the session `incomplete` for good.
- The Provider copies into the new session every field the create omitted and
  the tour request carried: `renter`, and `move.move_in_date` when Move is
  active on the session.
- The Provider copies the fields of a
  [provider extension](../../provider-extensions.md) that the tour request
  carried only when that extension is also active on the session. For example,
  `site_a_lead` from Site A's example extension `example.site-a.leasing.lead` is
  copied only when that extension is active on the session.
- The Provider returns the full session. From then on the Agent works with that
  full session, and a later update resends every field, copied fields included.
- Prefill happens once, at create. A valid `tour_request_id` is echoed on the
  session.

### Create-Only Fields

`listing` and `tour_request_id` are **create-only**: they are set by Create
Application Session and never change afterwards (`ucp_request.update` is
`omit`).

- Agents **SHOULD NOT** send `listing` or `tour_request_id` on an update.
- Providers **MUST** ignore either field on an update, keep the stored value,
  and answer with an `info` message `field_ignored` on its path.

A session for another listing, or from another tour request, is a new session.

### Validation

A session is validated as [Validation](../../index.md#validation) describes:
unknown top-level fields are dropped with `field_ignored`, and an unknown field
inside a [closed object](../../reference.md#validation), such as `renter.ssn`,
is refused with `400 invalid_request`. What is specific to sessions:

- A well-formed body with wrong values, optional fields included, is stored and
  answered with `invalid` messages on the fields' paths. The session stays
  `incomplete` until the Agent fixes them. An absent required field is a
  `missing` message.
- Rules a schema cannot express are also `invalid` messages: a credit score
  range whose `min` is greater than its `max`, names on an occupant who is not
  a `co_applicant` or `guarantor`, an `occupant_count` that differs from the
  number of occupants.
- An invalid `tour_request_id` is the one exception: it is dropped with an
  `invalid` warning, as [Prefill From a Tour Request](#prefill-from-a-tour-request)
  describes.

See the [Reference](../../reference.md) page for the full validation order.

### Policies and Links

**Policies** are the Provider's rules for applying to this listing, returned in
`policies[]` as [Policy](../../reference.md#policy) objects. OpenRental defines
three well-known types, `dev.openrental.leasing.policy.application`,
`dev.openrental.leasing.policy.screening` and
`dev.openrental.leasing.policy.fair_housing`. The vocabulary is open.

A policy is reference data. When the Renter must see a policy, the Provider adds
a `warning` message whose `code` equals the policy `type`. The fair housing notice
is such a warning with `presentation: "disclosure"`, which the Agent shows and
never hides (see [Policy](../../reference.md#policy)).

`links[]` carries [Link](../../reference.md#link) objects, including
`terms_of_service` and `privacy_policy` (see
[Policies and Links](../../index.md#policies-and-links)).

### Renter Steps

A **Renter step** is something only the Renter can do on the Provider's site,
such as paying an application fee, consenting to tenant screening, or
supplying data from an extension the Agent did not activate. A Renter step
never blocks a session before Complete.

- Providers **MUST** announce every Renter step they know of before Complete
  as a `warning` message whose `code` is the error code it will carry at
  Complete: `fee_required`, `screening_consent_required` or
  `more_information_required`.
- Such a warning does not change `status`: the session is `incomplete` or
  `ready_for_complete` as its data decides.
- Providers **MUST NOT** answer a create or update with `requires_escalation`.
  Only Complete leads to it.
- Agents **MUST** show these warnings to the Renter before asking the Renter to
  approve submission.

This ensures the Renter knows about the fee or the screening before approving
submission. Complete is the only point where the session hands off to the
Provider's site.

For example, a session that is ready but whose listing charges an application
fee:

<!-- ucp:example schema=ucp:common/types/message -->
```json
{
  "type": "warning",
  "code": "fee_required",
  "content": "This listing charges a $35 application fee. After you submit, you pay it on our site before the application reaches the landlord."
}
```

### Listing Unavailable

When the listing becomes unavailable, for example because it was rented, an
open session (`incomplete`, `ready_for_complete` or `requires_escalation`) can
no longer complete.

- Providers **MUST** move such a session to `canceled` with an `error` message
  `listing_unavailable` whose `severity` is `unrecoverable`.
- The Agent sees it on the next Update, Complete or Get Application Session,
  which returns the `canceled` session as a business outcome, not
  `invalid_state`.
- The Agent tells the Renter, and creates a new session only for another
  listing.

### Status Lifecycle

The Provider sets `status` on every response; the Agent reads `messages[]` to
learn what is needed to progress. Updates move a session between `incomplete`
and `ready_for_complete`. Complete moves a `ready_for_complete` session to
`completed`, `complete_in_progress` or `requires_escalation`. A session expires
at `expires_at`, by default 6 hours after its last update, and is then
`canceled`. The Agent can cancel an `incomplete`, `ready_for_complete` or
`requires_escalation` session, and the Provider cancels one whose listing
becomes unavailable.

```mermaid
stateDiagram-v2
    [*] --> incomplete
    [*] --> ready_for_complete
    incomplete --> ready_for_complete: Update completes the data
    ready_for_complete --> incomplete: Update removes data
    ready_for_complete --> completed: Complete
    ready_for_complete --> complete_in_progress: Complete
    ready_for_complete --> requires_escalation: Complete
    complete_in_progress --> completed
    complete_in_progress --> requires_escalation
    requires_escalation --> completed: Renter finishes at continue_url
    incomplete --> canceled
    ready_for_complete --> canceled
    requires_escalation --> canceled
    completed --> [*]
    canceled --> [*]
```

### Status Values

- **`incomplete`**: Required data is missing or invalid. The Agent inspects
  `messages[]` and resolves them with Update Application Session.
- **`ready_for_complete`**: The session has everything the Provider needs. The
  Agent shows the Renter the session's warnings, including any Renter step, and
  **MAY** call Complete Application Session once the Renter approves
  submission.
- **`complete_in_progress`**: Complete was accepted and the Provider is
  submitting the application. The response carries no `application`. The Agent
  uses Get Application Session to observe the outcome, `completed` or
  `requires_escalation`. The session cannot be updated or canceled.
- **`requires_escalation`**: Complete found a Renter step. The Renter already
  approved submission; the Agent gives the Renter `continue_url`, and the
  session becomes `completed` when the Renter finishes there (see
  [Completion After Escalation](#completion-after-escalation)). The session
  cannot be updated; `expires_at` is when `continue_url` stops working.
- **`completed`**: The application was submitted. `application` names it. The
  session is immutable; the Agent follows the application through the
  [Application](../application/index.md) capability.
- **`canceled`**: The session was canceled by the Agent, expired, or its
  listing became unavailable. The Agent creates a new session if the Renter
  still wants to apply.

A session is `ready_for_complete` only when it has `listing.url`, the
`renter` fields `first_name`, `last_name`, `email` and `phone_number`, and
`consent`. A Provider **MAY** require more and says so with `messages[]`.

### Error Handling

The `messages[]` array carries errors, warnings and informational messages about
the session. `ucp.status` is `success` when the response carries the session and
`error` when it carries only error information. Each error message carries a
`type`, `code`, `severity`, `content` and an optional `path`, an RFC 9535 JSONPath
into the response. The `severity` field prescribes the Agent's next step:

| Severity | Meaning | Agent Action |
| :--- | :--- | :--- |
| `recoverable` | The Agent can resolve the condition in band. | Fix the inputs and send Update Application Session. |
| `requires_buyer_input` | The Provider needs data it cannot collect through the application programming interface (API). | Hand off through `continue_url`. |
| `requires_buyer_review` | The Renter must review or authorize on the Provider's site. | Hand off through `continue_url`. |
| `unrecoverable` | No session exists to act on. | Start again with new inputs, or hand off through `continue_url` when present. |

The `requires_buyer_*` severities refer to the Renter and appear only with
`requires_escalation`, as [Severity](../../reference.md#severity) requires.

#### Standard Errors

| Code | Severity | Description |
| :--- | :--- | :--- |
| `missing` | `recoverable` | A required field is absent. `path` names it. |
| `invalid` | `recoverable` | A field has a wrong value, such as a malformed email. |
| `listing_unavailable` | `unrecoverable` | The listing is unknown, unpublished, already rented, or not open to applications through the protocol. On a create it comes in an error response; on an open session it comes with `status` `canceled`. |
| `not_found` | `unrecoverable` | The session does not exist or was created by another Agent. |
| `fee_required` | `requires_buyer_review` | On `requires_escalation`: the Renter must pay an application fee at `continue_url`. |
| `screening_consent_required` | `requires_buyer_review` | On `requires_escalation`: the Renter must consent to tenant screening at `continue_url`. |
| `more_information_required` | `requires_buyer_input` | On `requires_escalation`: the Provider needs data the Agent cannot send, for example from an extension it did not activate; the Renter supplies it at `continue_url`. |

#### Warning and Info Codes

| Code | Type | Description |
| :--- | :--- | :--- |
| `fee_required`, `screening_consent_required`, `more_information_required` | `warning` | Before Complete: a [Renter step](#renter-steps) that Complete will hand off. |
| `continue_url_expiring` | `warning` | On `requires_escalation`: `continue_url` stops working soon, at `expires_at`. |
| `invalid` | `warning` | On create: `tour_request_id` names no tour request of this Agent for the same listing. It was dropped and nothing was prefilled. |
| `dev.openrental.leasing.policy.fair_housing` | `warning` | The fair housing notice, with `presentation: "disclosure"`. |
| `field_ignored` | `info` | A top-level field that is not core and not from an active extension, or a create-only field sent on an update, was ignored. |

Providers **MAY** define their own codes, prefixed with the same `<provider>_`
prefix as their extension fields (for example `site_a_…`). See the
[Reference](../../reference.md) page for every message and transport error
code.

When the Provider refuses to create a session, or the session does not exist,
the response is an [error response](../../reference.md#error-response) with
`ucp.status: "error"` and no session. It carries `continue_url` when a page on
the Provider's site can help the Renter. For example, a create for a listing
that is already rented:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": { "version": "2026-08-25", "status": "error" },
  "messages": [
    {
      "type": "error",
      "code": "listing_unavailable",
      "path": "$.listing.url",
      "content": "This unit has been rented and is no longer accepting applications.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://www.example.com/listings/4127-elm-st-unit-4b"
}
```

## Continue URL

The `continue_url` field hands the session from the Agent to the Provider's own
site, where the Renter continues and finishes the application.

### Availability

A session carries `continue_url` only when `status` is `requires_escalation`,
and error responses and transport errors can carry one too, as
[Continue URL](../../index.md#continue-url) requires.

### Format

The `continue_url` **SHOULD** open the session with its data already filled in. The recommended
form is an opaque URL backed by the session the Provider stores, such as
`https://www.example.com/apply/ors_01JD7Q4K8M`. It works until the session's
`expires_at`, which the Provider sets on `requires_escalation` to give the
Renter time to finish. A `continue_url_expiring` warning **MAY** remind the
Agent before then.

The URL opens the Renter's application, so the Agent gives it only to the
Renter. Payment of the application fee, consent to tenant screening and signing
happen on the Provider's site and never pass through the protocol.

### Completion After Escalation

Sessions send no events, so the Agent learns the outcome of an escalated
session from the application.

- When the Renter finishes at `continue_url`, the session becomes `completed`
  and the Provider creates the application. Providers **MUST** send the
  Application event for its creation, as
  [Events](../application/index.md#events) requires. Its
  `application_session_id` names the session, so the event tells the Agent
  that the Renter finished.
- Agents **MAY** rely on that event and not poll a `requires_escalation`
  session.
- A session whose Renter never finishes becomes `canceled` at `expires_at`.
  The Agent sees this with Get Application Session.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST** obtain the Renter's approval of the data and of the consent statement
  before Create or Update Application Session.
- **MUST NOT** call Complete Application Session without the Renter's explicit
  approval to submit.
- **MUST** show the Renter every `warning`, including Renter steps, before
  asking the Renter to approve submission.
- **MUST** hand off through `continue_url` when `status` is
  `requires_escalation`.
- **MUST** stop polling a session after its `expires_at`.
- **SHOULD** treat session data as ephemeral and discard it once the session is
  `completed` or `canceled`.

### Provider

- **MUST NOT** submit anything to the Landlord before Complete Application
  Session is accepted or the Renter finishes at `continue_url`.
- **MUST** treat a `completed` session as immutable.
- **SHOULD** surface every message as early as possible, so the Agent can resolve
  it before Complete.

## Capability Schema Definition

The Application Session resource. A field marked **Extension** is added by that
official extension and is present only when the extension is active on the
session.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `ucp` | [Response envelope](../../reference.md#response-envelope) | **Required**; omit in requests | Protocol version, status and the capabilities active on this session. |
| `id` | string | **Required**; omit in requests | Session ID, assigned by the Provider. |
| `status` | string | **Required**; omit in requests | **Enum:** `incomplete`, `ready_for_complete`, `complete_in_progress`, `requires_escalation`, `completed`, `canceled`. |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing the Renter applies for. Create only: ignored on update. |
| `renter` | [Renter](../../reference.md#renter) | Optional | The primary applicant. `first_name`, `last_name`, `email` and `phone_number` are needed for `ready_for_complete`. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval to share this data with this listing. |
| `message` | string | Optional | A note to the Landlord. 1 to 2000 characters. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference, echoed back. |
| `tour_request_id` | string | Optional | A tour request this Agent made at this Provider for the same listing. Prefills the session. Create only: ignored on update. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals for relevance and localization. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data observed by the Agent, for abuse prevention. |
| `messages` | Array[[Message](../../reference.md#message)] | Response only | Errors, warnings and information about the session. Not to be confused with `message`, the Renter's text to the Landlord. |
| `links` | Array[[Link](../../reference.md#link)] | **Required**; omit in requests | Includes `terms_of_service` and `privacy_policy`. |
| `policies` | Array[[Policy](../../reference.md#policy)] | Response only | The Provider's application, tenant screening and fair housing policies. |
| `continue_url` | string (URI) | Response only | Provider page where the Renter finishes the application. Present only when `status` is `requires_escalation`. |
| `expires_at` | string (date-time) | Response only | When the session expires. Default 6 hours after the last update. On `requires_escalation`, when `continue_url` stops working. |
| `application` | [Application Confirmation](#application-confirmation) | Response only | The application this session created. Present when `status` is `completed`. |
| `created_at` | string (date-time) | **Required**; omit in requests | When the session was created. |
| `updated_at` | string (date-time) | **Required**; omit in requests | When the session last changed. |
| `move` | [Move](../extensions/move.md#move) | Optional | **Extension:** [Move](../extensions/move.md). The Renter's desired move-in date. |
| `occupants` | Array[[Occupant](../extensions/household.md#occupant)] | Optional | **Extension:** [Household](../extensions/household.md). Everyone who will live in the unit, plus any guarantor, by role and age group (`adult` or `minor`). Exactly one entry is the `primary`, the Renter. |
| `occupant_count` | integer | Optional | **Extension:** [Household](../extensions/household.md). Total number of people who will live in the unit, the Renter included. Equals the number of `occupants` entries other than guarantors when both are sent. Minimum `1`, maximum `20`. |
| `pets` | Array[[Pet](../extensions/household.md#pet)] | Optional | **Extension:** [Household](../extensions/household.md). Pets that will live in the unit. An empty array means no pets. |
| `financials` | [Financials](../extensions/financials.md#financials) | Optional | **Extension:** [Financials](../extensions/financials.md). Self-reported gross income, other income and credit score range. |
| `employment` | [Employment](../extensions/employment.md#employment) | Optional | **Extension:** [Employment](../extensions/employment.md). Current employment. |
| `rental_history` | [Rental History](../extensions/rental-history.md#rental-history) | Optional | **Extension:** [Rental History](../extensions/rental-history.md). Previous and current residences, most recent first. |
| `vehicles` | Array[[Vehicle](../extensions/vehicles.md#vehicle)] | Optional | **Extension:** [Vehicles](../extensions/vehicles.md). Vehicles the household will park at the property. |

Household, Financials, Employment, Rental History and Vehicles extend only
application sessions; Move also extends tour requests and inquiries. Providers
**MAY** add their own fields through
[provider extensions](../../provider-extensions.md), such as `site_a_lead` from
Site A's example extension `example.site-a.leasing.lead`.

## Operations

The Application Session capability defines the following logical operations.

| Operation | Description |
| :--- | :--- |
| **Create Application Session** | Starts a session for one listing. |
| **Get Application Session** | Returns the current state of a session. |
| **Update Application Session** | Replaces the session's data. |
| **Complete Application Session** | Submits the application to the Landlord. |
| **Cancel Application Session** | Abandons a session that was not submitted. |

Every operation that changes state carries an idempotency key. A retry with the
same key and the same body returns the stored response; the same key with a
different body is refused. See the [REST Binding](../../rest.md) for
headers and status codes.

### Create Application Session

The Agent calls Create Application Session once the Renter has decided to apply
and approved the data and the consent statement. The Provider validates the
request, prefills it from `tour_request_id` when present, and returns the full
session.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `listing` | [Listing](../../reference.md#listing) | **Required** | The listing. `listing.url` is the page the Renter is looking at. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval. |
| `renter` | [Renter](../../reference.md#renter) | Optional | The primary applicant. |
| `message` | string | Optional | A note to the Landlord. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference. |
| `tour_request_id` | string | Optional | A tour request to prefill from. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data. |
| Extension fields | | Optional | Fields of every extension active on the session. |

**Output:** the Application Session. When the Provider refuses the create, an
error response with `listing_unavailable` and no session.

For example, an Agent with Move, Household, Financials, Rental History and
Vehicles active creates a session without the Renter's phone number:

<!-- ucp:example schema=application_session op=create direction=request extensions=move,household,financials,rental_history,vehicles -->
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
  "message": "I'm moving for work in January and would love to apply.",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my rental profile with this listing so I can apply.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "good" }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "1200 Barton Springs Rd, Apt 210",
          "address_locality": "Austin",
          "address_region": "TX",
          "postal_code": "78704",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Job relocation"
      }
    ]
  },
  "vehicles": [
    { "type": "car", "make": "Toyota", "model": "Corolla", "year": 2019 }
  ]
}
```

The Provider stores the session and reports the missing phone number:

<!-- ucp:example schema=application_session direction=response extensions=move,household,financials,rental_history,vehicles -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.financials": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.vehicles": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "incomplete",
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
  "message": "I'm moving for work in January and would love to apply.",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my rental profile with this listing so I can apply.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "good" }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "1200 Barton Springs Rd, Apt 210",
          "address_locality": "Austin",
          "address_region": "TX",
          "postal_code": "78704",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Job relocation"
      }
    ]
  },
  "vehicles": [
    { "type": "car", "make": "Toyota", "model": "Corolla", "year": 2019 }
  ],
  "messages": [
    {
      "type": "error",
      "code": "missing",
      "path": "$.renter.phone_number",
      "content": "A phone number is required to apply.",
      "severity": "recoverable"
    },
    {
      "type": "warning",
      "code": "dev.openrental.leasing.policy.fair_housing",
      "path": "$.listing",
      "content": "This unit is offered without regard to race, color, religion, sex, disability, familial status or national origin.",
      "presentation": "disclosure",
      "url": "https://www.example.com/fair-housing"
    }
  ],
  "policies": [
    {
      "type": "dev.openrental.leasing.policy.application",
      "description": { "plain": "Applications are reviewed in the order they are received. Every adult applicant goes through tenant screening after the application is submitted." },
      "url": "https://www.example.com/policies/applications"
    },
    {
      "type": "dev.openrental.leasing.policy.fair_housing",
      "description": { "plain": "Equal housing opportunity notice." },
      "url": "https://www.example.com/fair-housing"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Get Application Session

Returns the current state of a session. Only the Agent that created a session can
read it; for any other Agent, and for an unknown ID, the Provider returns an error
response with `not_found`. An open session whose listing became unavailable is
returned `canceled` (see [Listing Unavailable](#listing-unavailable)). After a
session is `completed` or `canceled`, the Provider decides how long it remains
readable.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The session ID. |

**Output:** the Application Session.

### Update Application Session

Performs a **full replacement** of the session's data. The Agent **MUST** send
every field it wants the session to keep, including fields the Provider copied
from a tour request; a field left out is removed. The
[create-only fields](#create-only-fields) `listing` and `tour_request_id` keep
their stored values. Only an `incomplete` or `ready_for_complete` session can be
updated. An update of any other session, `requires_escalation` and
`complete_in_progress` included, is refused with the transport error
`invalid_state` (OpenRental addition). When the listing has become
unavailable, the update is not applied and the response is the `canceled`
session.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The session ID. |
| `consent` | [Consent](../../reference.md#consent) | **Required** | The Renter's approval, covering the data now sent. |
| `renter` | [Renter](../../reference.md#renter) | Optional | The primary applicant. |
| `message` | string | Optional | A note to the Landlord. Not to be confused with `messages`, the Provider's errors, warnings and notices. |
| `client_reference` | [Client Reference](../../reference.md#client-reference) | Optional | The Agent's own reference. |
| `context` | [Context](../../reference.md#signals-and-context) | Optional | Provisional signals. |
| `signals` | [Signals](../../reference.md#signals-and-context) | Optional | Environment data. |
| Extension fields | | Optional | Fields of every extension active on the session. |

**Output:** the Application Session.

For example, the Agent adds the phone number and resends everything else except
the create-only `listing`:

<!-- ucp:example schema=application_session op=update direction=request extensions=move,household,financials,rental_history,vehicles -->
```json
{
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550123"
  },
  "message": "I'm moving for work in January and would love to apply.",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my rental profile with this listing so I can apply.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "good" }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "1200 Barton Springs Rd, Apt 210",
          "address_locality": "Austin",
          "address_region": "TX",
          "postal_code": "78704",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Job relocation"
      }
    ]
  },
  "vehicles": [
    { "type": "car", "make": "Toyota", "model": "Corolla", "year": 2019 }
  ]
}
```

The response is the same session with `status` `ready_for_complete`, no `missing`
message and a new `updated_at`.

### Complete Application Session

Submits the application to the Landlord. Complete is a command on the session,
not an update: it carries no body and changes no field the Agent sent. The Agent
calls it only from `ready_for_complete` and only after the Renter approves
submission. On a session Complete already moved (`complete_in_progress`,
`requires_escalation` or `completed`) the Provider returns the session
unchanged, as [Repeated Commands](../../reference.md#repeated-commands)
describes. From `incomplete` or `canceled` the Provider refuses it with
`invalid_state`.

The response is the session:

- When submission finishes at once, `status` is `completed` and `application`
  names the new application.
- When the Provider accepts submission for asynchronous processing, `status` is
  `complete_in_progress` and `application` is absent.
- When the session has a [Renter step](#renter-steps), `status` is
  `requires_escalation` with a `continue_url` and a `requires_buyer_review` or
  `requires_buyer_input` error. The Renter already approved submission, so
  when the Renter finishes on the Provider's site the session becomes
  `completed` without another Complete.
- When the listing has become unavailable, `status` is `canceled` with a
  `listing_unavailable` message.

A `complete_in_progress` session later becomes `completed` or
`requires_escalation`.

The Agent **MUST NOT** use Complete to poll. When the Agent receives no response,
it **MAY** resend the identical request with the same idempotency key. The
Provider replays the stored response, or returns the session unchanged when
Complete already moved it, so the application is never submitted twice.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The session ID. |

**Output:** the Application Session.

For example, a Provider that submits at once:

<!-- ucp:example schema=application_session direction=response extensions=move,household,financials,rental_history,vehicles -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.financials": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.rental_history": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.vehicles": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "completed",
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
  "message": "I'm moving for work in January and would love to apply.",
  "consent": {
    "granted_at": "2026-11-16T19:58:02Z",
    "statement": "Share my rental profile with this listing so I can apply.",
    "contact": { "email": true, "sms": true, "calls": false }
  },
  "client_reference": {
    "id": "agent-req-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-15"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "financials": {
    "income": { "amount": 9600000, "currency": "USD", "period": "year" },
    "credit_score_range": { "band": "good" }
  },
  "rental_history": {
    "residences": [
      {
        "address": {
          "street_address": "1200 Barton Springs Rd, Apt 210",
          "address_locality": "Austin",
          "address_region": "TX",
          "postal_code": "78704",
          "address_country": "US"
        },
        "move_in_date": "2023-08-01",
        "monthly_rent": 185000,
        "currency": "USD",
        "landlord_contact_allowed": true,
        "reason_for_leaving": "Job relocation"
      }
    ]
  },
  "vehicles": [
    { "type": "car", "make": "Toyota", "model": "Corolla", "year": 2019 }
  ],
  "application": {
    "id": "ora_01JD9X2P5R",
    "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
    "label": "Application #48213"
  },
  "policies": [
    {
      "type": "dev.openrental.leasing.policy.application",
      "description": { "plain": "Applications are reviewed in the order they are received. Every adult applicant goes through tenant screening after the application is submitted." },
      "url": "https://www.example.com/policies/applications"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:02:00Z"
}
```

A Provider that needs the application fee paid on its own site answers Complete
with a handoff instead. This one activates no extensions:

<!-- ucp:example schema=application_session direction=response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD8R2N5T",
  "status": "requires_escalation",
  "listing": {
    "url": "https://rentals.example.org/homes/88-pine-ave"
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
  "messages": [
    {
      "type": "error",
      "code": "fee_required",
      "content": "Pay the $35 application fee on our site to submit your application.",
      "severity": "requires_buyer_review"
    }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.org/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.org/privacy" }
  ],
  "continue_url": "https://rentals.example.org/apply/ors_01JD8R2N5T/finish",
  "expires_at": "2026-11-23T20:02:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:02:00Z"
}
```

### Cancel Application Session

Abandons a session that was not submitted. Any open session (`incomplete`,
`ready_for_complete` or `requires_escalation`) **SHOULD** be cancelable.
Canceling a `requires_escalation` session makes `continue_url` stop working.
Canceling a `canceled` session returns it unchanged, as
[Repeated Commands](../../reference.md#repeated-commands) describes. The
Provider refuses a cancel of a `complete_in_progress` or `completed` session
with `invalid_state`, because a submission in progress either completes or
escalates. A canceled session cannot be reopened. To take
back a submitted
application, the Agent withdraws the [Application](../application/index.md)
instead.

**Inputs**

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | The session ID. |

**Output:** the Application Session with `status` `canceled`.

## Transport Bindings

The abstract operations above are bound to transport protocols as defined below:

- [Application Session REST Binding](rest.md): the RESTful API mapping of
  these operations, with examples. The rules every capability shares, such as
  headers, status codes and signing, are on the service-level [REST
  Binding](../../rest.md) page.

## Entities

Types shared by every OpenRental capability (Listing, Renter, Consent, Client
Reference) and the types Message, Link, Policy, Context and Signals are
defined on the [Reference](../../reference.md) page.

### Application Confirmation

The application a completed session created. The full record is read through the
[Application](../application/index.md) capability.

| Name | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `id` | string | **Required** | Application ID. |
| `permalink_url` | string (URI) | **Required** | Page on the Provider's site where the Renter can see the application. |
| `label` | string | Optional | Human-readable reference shown to the Renter. |
