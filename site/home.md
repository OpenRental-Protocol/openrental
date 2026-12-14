# OpenRental Protocol

An open, extensible protocol for AI agents in real estate and rentals. Version
`2026-12-01`, Working Draft.

## What It Is

Renters search for rentals with AI agents, but listing sites give those agents
no standard way to act for them. OpenRental defines that interface: an agent
can send an inquiry about a listing, request a tour, or draft and submit a
rental application, then follow each one to the answer from the landlord or
property manager.

A listing site that implements the protocol accepts requests from any agent
that speaks it, and an agent that implements it works with every listing site
that supports it. The renter approves every request, and tenant screening,
fees and lease signing stay on the listing site.

## See It in Action

Three short concept videos show an AI assistant using OpenRental for a renter,
Maya. Site A, Site B and Site C are concept listing sites, not real services.
Site D, in the tour video, is a site without OpenRental.

<div class="videos">
<figure class="video"><video controls preload="none" playsinline poster="videos/inquiry.jpg" aria-label="Inquiry video"><source src="videos/inquiry.mp4" type="video/mp4"></video><figcaption><strong>Inquiry.</strong> Maya asks three listings one question. The answers come back to her chat.</figcaption></figure>
<figure class="video"><video controls preload="none" playsinline poster="videos/tour.jpg" aria-label="Tour request video"><source src="videos/tour.mp4" type="video/mp4"></video><figcaption><strong>Tour request.</strong> Maya shares four listings and when she's free. Her assistant requests the tours and asks her when needed.</figcaption></figure>
<figure class="video"><video controls preload="none" playsinline poster="videos/apply.jpg" aria-label="Application video"><source src="videos/apply.mp4" type="video/mp4"></video><figcaption><strong>Application.</strong> Maya applies for the place she toured and gets the decision in her chat.</figcaption></figure>
</div>

## Architecture

<!-- include:architecture -->

## Built on UCP

OpenRental is a vendor service, `dev.openrental.leasing`, of the
[Universal Commerce Protocol](https://ucp.dev) (UCP), an open standard for
agents to transact with businesses. It takes discovery, negotiation, messages,
signatures, idempotency and webhooks from UCP, so an agent that already speaks
UCP can reuse most of its code. OpenRental adds the rental resources:
inquiries, tour requests, application sessions and applications. See
[Built on UCP](../spec/2026-12-01/index.md#built-on-ucp) in the specification.

## Extensible

- **Core fields** are the ones every listing site's leads share: the listing,
  the renter's name and contact details, and a message.
- **Official extensions** add groups of fields: move, household, financials,
  employment, rental history, vehicles, conversation and tour booking. Each listing site
  declares only the ones it wants.
- **Provider extensions** let any listing site add its own fields under its
  own domain, without a specification release. Each field name starts with a
  prefix for its provider, so fields from different sites cannot collide.
- **Promotion** moves fields that several sites adopt into official extensions
  in a later version.
- **More services** can use the `dev.openrental.*` namespace for real estate
  beyond leasing.

## Explore

- [Getting Started](../spec/2026-12-01/getting-started.md): build an Agent or a Provider step by step
- [Specification](../spec/2026-12-01/index.md)
- [Interactive demo](demo/): cases, payloads and errors against sample
  providers
- [Schemas](schemas/2026-12-01/) and the
  [OpenAPI document](services/2026-12-01/leasing/rest.openapi.json)
- [Changelog](../changelog/2026-12-01.md)
- [Source on GitHub](https://github.com/OpenRental-Protocol/openrental): the spec, schemas and this site, under Apache 2.0
