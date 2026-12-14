# Versioning

OpenRental versions its service, capabilities and extensions by date. This page defines how versions are
named, how they are selected, how a version matures, and which changes need a
new version.

## Version Format

Versions use the format `YYYY-MM-DD`. Each OpenRental version is a complete
snapshot: the `dev.openrental.leasing` service, its four capabilities, its
official extensions, their schemas and the REST binding, published together
under that date. This version is `2026-12-01`.

## Protocol and Capability Versions

Two kinds of version appear in every profile and response.

| Version | Where | This version | Selected by |
|---|---|---|---|
| Protocol version | `ucp.version` | `2026-08-25` | The Agent, from the Provider's `version` and `supported_versions`. |
| Capability version | `version` on each service, capability and extension entry | `2026-12-01` | Negotiation, by exact match. |

- OpenRental `2026-12-01` requires protocol version `2026-08-25` or later, stated in each schema's `requires.protocol.min`.
- Every `dev.openrental.leasing.*` service, capability and extension entry
  **MUST** declare `2026-12-01` for this version.
- OpenRental versions advance independently of the protocol version: a new
  protocol release does not by itself create a new OpenRental version.
- Provider extensions version independently of OpenRental; their authors
  declare the OpenRental versions they need through `requires`.

### Protocol Version Selection

A Provider's `/.well-known/ucp`
declares its current protocol version in `ucp.version`. A Provider that still
serves an older protocol version **SHOULD** list it in `supported_versions`,
mapped to the URL of a complete profile for that version. An Agent picks a
version both support, preferring the newest, and uses that profile. A Provider
**MUST** answer a request at a protocol version it does not support with
`422 version_unsupported`. Selection is described in
[Protocol Version](https://ucp.dev/2026-08-25/specification/overview/#protocol-version) in the Universal Commerce Protocol
(UCP) specification.

### Capability Version Selection

Capability versions are compared only for exact equality. Each capability and
extension in a profile is an array; a Provider that supports more than one
OpenRental version lists each as an entry. The later version `2027-06-01` in this
example is hypothetical:

```json
{
  "dev.openrental.leasing.application_session": [
    {
      "version": "2027-06-01",
      "spec": "https://openrental.dev/spec/2027-06-01/leasing/application-session/",
      "schema": "https://openrental.dev/schemas/2027-06-01/application_session.json"
    },
    {
      "version": "2026-12-01",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/application-session/",
      "schema": "https://openrental.dev/schemas/2026-12-01/application_session.json"
    }
  ]
}
```

Negotiation selects the newest version both profiles list. A capability with
no shared version is not active. Older OpenRental versions are listed as extra
entries in the same profile. `supported_versions` is used only for older
protocol versions.

## Maturity

Each OpenRental version passes through three stages.

| Stage | Meaning | Public discovery |
|---|---|---|
| **Working Draft** | Under development. Anything can change without notice, including breaking changes within the same date. | **MUST NOT** appear. |
| **Candidate** | Feature-complete and open for implementation feedback. Only defects are fixed. | **MUST NOT** appear. |
| **Stable** | Published and frozen. Only backwards-compatible changes and security fixes are made under the same date. | **MAY** appear. |

This version, `2026-12-01`, is a **Working Draft**.

- A Provider **MUST NOT** advertise a Working Draft or Candidate version in a
  public `/.well-known/ucp`. This keeps Agents from depending on changes made without notice.
- Agents and Providers **MAY** use a Working Draft or Candidate version by
  private agreement, for example on a staging host or through a profile
  shared out of band. Such use carries no compatibility guarantee.
- A version's date does not change when it moves from one stage to the next.
- A Stable version is never withdrawn from `openrental.dev`; its schemas stay
  at their published URLs.

## Compatible and Breaking Changes

A change is **backwards-compatible** when every conforming Agent and Provider
keeps working without change. Backwards-compatible changes **MAY** be made to a
Stable version:

- Adding an optional field to a response, outside a closed object
- Adding an optional field to a request, outside a closed object
- Adding a new message code or transport error code
- Adding a well-known value to an open vocabulary
- Adding a new official extension
- Changing the order of fields, or the length or format of opaque identifiers

A change is **breaking** when a conforming integration could stop working.
Breaking changes **MUST** go into a new version:

- Removing or renaming a field, an operation or an endpoint
- Adding an operation or an endpoint to an existing capability, because
  capability versions match exactly and an Agent cannot otherwise detect that
  a Provider supports it
- Changing a field's type or meaning
- Making an optional field required
- Adding a value to a closed set, such as a status, an occupant role, a credit
  band or an income period
- Closing an open object, or adding any member to a closed object, because an
  older implementation answers the new member with `400 invalid_request`
- Changing a status lifecycle or the meaning of a code
- Changing authentication, signing or idempotency requirements

## Deprecation

When a later OpenRental version is Stable, Providers **SHOULD** keep listing
the earlier version for at least six months, so Agents can move over. After
that, removing a version from a profile is the Provider's own decision. The
protocol sets no other deprecation schedule.

## History

Changes in each version are listed in the [Changelog](../../changelog/2026-12-01.md).
