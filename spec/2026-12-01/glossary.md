# Glossary

This glossary defines the terms and acronyms used throughout the OpenRental
specification. Terms OpenRental takes from the Universal Commerce Protocol
(UCP) keep UCP's meaning; the UCP name is given where OpenRental uses another
word. Entries are in alphabetical order within each category.

## Roles

| Term | UCP name | Definition |
|---|---|---|
| **Agent** | Platform | Software acting for a Renter, such as an AI assistant, that discovers Providers and sends OpenRental requests. |
| **Landlord** | — | The person or company that decides on inquiries, tours and rental applications for a listing. The role covers the owner and the property managers and leasing agents who act for the owner. The Landlord works in the Provider's own tools and never calls the protocol. |
| **Provider** | Business | The listing site, property management system or landlord portal that hosts a listing, publishes `/.well-known/ucp`, and answers OpenRental requests. |
| **Renter** | Buyer | The person looking for a rental unit: a prospective tenant, an applicant once applying, and a tenant only after signing a lease. The Renter approves every request the Agent sends and does anything that needs a handoff. |

## Protocol

| Term | Definition |
|---|---|
| **Active extension** | An extension whose fields are exchanged on a given resource: both profiles declare it at a shared version, the resource's capability is active, and the extension extends that capability. It appears in the resource's `ucp.capabilities`. |
| **Business outcome** | The result of a request the Provider processed, returned with HTTP `200` or `201` and the `ucp` envelope. Problems are reported in `messages[]`; when no resource exists, the body is an [error response](reference.md#error-response). |
| **Capability** | A resource type a Provider supports, such as `dev.openrental.leasing.inquiry`. Declared in profiles with a version and a schema. |
| **Closed object** | An object whose schema forbids unknown members. In OpenRental, the objects listed under [Validation](reference.md#validation), mostly those that carry personal data; they carry no `ucp` member. An unknown member is a `400 invalid_request` transport error. |
| **Closed set** | A string field whose schema lists every allowed value, such as a status, an occupant role, a credit band or an income period. Any other value is an `invalid` message. |
| **Composed schema** | A resource schema combined with the schemas of every extension active on that resource. Providers validate requests against it. |
| **Consent** | The Renter's approval to share a resource's data with one listing, together with the channels on which the Provider can contact the Renter. An OpenRental core field. |
| **Core** | The fields a capability carries without any extension: the listing, the Renter's name and contact details, a message, consent and the Agent's reference. They are the fields the leads of every listing site share. |
| **Create-only field** | A request field that the create sets and that never changes afterwards, such as an application session's `listing`. Sent on an update, it is ignored with a `field_ignored` message. |
| **Current-state snapshot** | The whole resource as the Provider holds it now. Every response and webhook carries one; OpenRental never sends deltas. |
| **Envelope** | The `ucp` object in every response and webhook body, carrying the protocol version, status and active capabilities. |
| **Extension** | An optional capability that adds fields to one or more parent capabilities, named in its `extends`. Official extensions use `dev.openrental.leasing.*`; provider extensions use the Provider's own domain. |
| **Full replacement** | Update semantics in which the request carries the whole resource. A field left out of an update is cleared. |
| **Handoff** | Sending the Renter to the Provider's own site, through `continue_url`, for a step the protocol does not carry, such as paying an application fee or consenting to tenant screening. |
| **Idempotency key** | A unique value in the `Idempotency-Key` header that makes a state-changing request safe to retry and protects it from replay. |
| **Intersection** | The capabilities and extensions both profiles declare at a shared exact version, after pruning extensions with no remaining parent. |
| **Message** | An entry in `messages[]` reporting an error, a warning or an info notice. Errors carry a severity. |
| **Official extension** | A `dev.openrental.leasing.*` extension. It carries fields that more than one listing site collects, or that every US rental application asks for. |
| **Open object** | An object whose schema allows unknown members; consumers ignore members they do not recognize. The top level of every resource is open. |
| **Open vocabulary** | A string field with listed well-known values in which consumers tolerate values they do not recognize. |
| **Profile** | A JSON document declaring a party's services, capabilities, extensions and signing keys. A Provider's is at `/.well-known/ucp`; an Agent's is at the URL in its `UCP-Agent` header. |
| **Provider extension** | An extension a Provider defines under its own domain, for fields only that Provider collects. It adds one top-level field named `<provider>_<name>`. |
| **Renter step** | Something only the Renter can do on the Provider's site, such as paying an application fee. It is a `warning` on a session before Complete, and Complete hands it off with `requires_escalation`. |
| **Session** | An application session: a draft rental application the Agent creates, updates and completes. It is modeled on UCP's checkout. |
| **Severity** | On an error message, who can resolve it: `recoverable`, `requires_buyer_input`, `requires_buyer_review` or `unrecoverable`. See [Severity](reference.md#severity). |
| **Transport error** | A non-2xx response for a request the Provider could not process, with a body of `code`, `content` and an optional `continue_url`. Nothing is stored. |
| **Webhook** | A signed request from the Provider to the Agent's `webhook_url` carrying a current-state snapshot of a resource that changed. |

## Leasing

| Term | Definition |
|---|---|
| **Applicant** | A Renter who has started a rental application. Co-applicants apply alongside the Renter. |
| **Application** | A rental application: the record a completed session creates. It follows the Landlord's decision to approve or deny it (status `declined`). It is modeled on UCP's order. It carries the status and links, not the Renter's data, which stays on the session. |
| **Application fee** | A fee the Landlord charges to process a rental application, usually to cover tenant screening. The Renter pays it on the Provider's site through a handoff. |
| **Assistance animal** | A service animal or support animal that a person with a disability needs. Under the Fair Housing Act it is not a pet, so pet rules, pet deposits and pet rent do not apply to it. |
| **Co-applicant** | An adult who applies with the Renter and signs the lease. |
| **Familial status** | A protected class under the Fair Housing Act. Providers do not ask about or use it. The Household extension asks only for an occupant count and whether each occupant is an adult or a minor. |
| **Gross income** | Income before taxes and deductions. Landlords often set a minimum gross monthly income as a multiple of the monthly rent. |
| **Guarantor** | An adult, also called a co-signer, who guarantees the lease and does not live in the rental unit. |
| **Inquiry** | A question about a listing sent to the Provider. The Landlord receives it as a lead. |
| **Lead** | The Landlord's and listing site's word for an incoming inquiry or prospective tenant. OpenRental uses it only for the Provider's side. |
| **Lease term** | The length of the lease, in months. Month-to-month is also a lease term. |
| **Listing** | The advertisement for a rental unit, or for a multifamily property with floorplans and units, identified in requests by the URL of its page. |
| **Monthly rent** | The rent due each month under the lease, in the listing's currency. |
| **Move-in date** | The date the Renter plans to start living in the rental unit, usually the first day of the lease. |
| **Occupancy limit** | The most people allowed to live in a rental unit, under local codes or the Landlord's policy. It applies to the number of occupants, which application sessions carry as an occupant count. |
| **Occupant** | A person who will live in the rental unit. On application sessions, occupants are listed by role and as adult or minor; `occupant` is also the role of one who does not sign the lease. |
| **Other income** | Income besides the main job, such as a second job, benefits or child support. Rental applications ask for it by source. |
| **Property** | The building or lot. A property can have many rental units. |
| **Rental history** | The residences an applicant has lived in, with dates, rent and whether each landlord may be contacted for a reference. Every US rental application asks for it. |
| **Rental unit** | What a listing offers for rent, such as a house, an apartment or a room. Also called a unit or a rental. |
| **Showing** | The Landlord's side of a tour: the Landlord or a leasing agent shows the rental unit to a prospective tenant. |
| **Tenant** | A Renter who has signed a lease. |
| **Tenant screening** | The Landlord's checks on an applicant, such as a credit check, a background check and eviction history. Screening happens on the Provider's site; OpenRental never carries screening results. |
| **Tour** | The Renter's look at a rental unit before applying: in person with the Landlord, self-guided, or virtual. The Landlord calls it a showing. |
| **Tour availability** | When the Renter is free to tour a rental unit. It is not part of the core. The Tour Booking extension carries the time windows the Renter approved for booking; a Provider that collects other availability carries it in its own provider extension, as in the Example Rentals example. |
| **Tour page** | The Provider's page where the Renter confirms, moves or cancels a tour. A tour request's `permalink_url` links to it. |
| **Tour request** | A request to tour a rental unit, followed until the tour is confirmed, canceled or completed. |

## Acronyms and Standards

| Term | Acronym | Definition |
|---|---|---|
| **Agent2Agent Protocol** | A2A | A protocol for communication between agents. OpenRental does not define an A2A binding in this version. |
| **Fair Housing Act** | — | United States law that prohibits housing discrimination based on protected classes: race, color, religion, sex, disability, familial status and national origin. OpenRental does not abbreviate it, since FHA usually means the Federal Housing Administration in US housing. |
| **FICO Score** | FICO | A credit score from Fair Isaac Corporation on a 300–850 scale. The Financials extension uses its five published score ranges as credit bands. |
| **HTTP Message Signatures** | — | RFC 9421, the signature format for OpenRental requests, webhooks and signed responses. |
| **Internet Assigned Numbers Authority** | IANA | Maintainer of the time zone database whose names, such as `America/Los_Angeles`, the tour availability example uses. |
| **International Organization for Standardization** | ISO | Publisher of the standards used for currency codes (ISO 4217) and country codes (ISO 3166-1). |
| **JSON Web Key** | JWK | RFC 7517, the format of public keys in a profile's `keys`. |
| **Model Context Protocol** | MCP | A protocol connecting AI models to tools. OpenRental does not define an MCP binding in this version. |
| **Request for Comments** | RFC | A numbered document in the series that publishes internet standards, such as RFC 3339 for dates and RFC 9421 for signatures. |
| **Universal Commerce Protocol** | UCP | The open protocol OpenRental builds on, for discovery, negotiation, messages, signatures and extensions. See [Built on UCP](index.md#built-on-ucp). |
