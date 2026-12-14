# OpenRental Protocol

An open protocol for AI agents to send inquiries, tour requests and rental
applications to listing sites, and to follow each one to the landlord's answer.
It's built on the [Universal Commerce Protocol](https://ucp.dev) (UCP) as the
`dev.openrental.leasing` service.

Version `2026-12-01` is a working draft. Read it at
[openrental.dev](https://openrental.dev), or try the
[interactive demo](https://openrental.dev/demo/).

## What's here

| Path | What |
|---|---|
| `spec/` | The specification, one folder per version |
| `schemas/` | JSON Schemas for every resource and official extension |
| `services/` | The OpenAPI document for the REST binding |
| `examples/` | Example payloads, each checked against the schemas |
| `changelog/` | What each version defines |
| `lib/protocol/` | Reference code for signatures, digests and negotiation |
| `demo/` | The interactive demo |
| `site/` | The build for openrental.dev |
| `vendor/ucp/` | UCP's schemas, used offline by the tests |

## Develop

Requires Node 26.

```bash
npm ci
npm test       # schemas, examples, demo payloads, links
npm run build  # renders the site into dist/
```

## Contributing

Small fixes go straight to a pull request. Changes to rules or schemas start as
an enhancement proposal. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Governance

OpenRental is licensed under Apache 2.0. NMBR edits the draft for now. We are
forming a small steering group of listing sites, property management systems and
agent builders, and its founding members will write the group's charter
together: how members join, how decisions are made and how the editor role
passes on. Until then, changes are proposed as issues or pull requests and
discussed in the open.

To join the group, email [hello@openrental.dev](mailto:hello@openrental.dev).
