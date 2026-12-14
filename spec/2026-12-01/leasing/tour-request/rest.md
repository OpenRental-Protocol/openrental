# Tour Request Capability - REST Binding

This document specifies the REST binding for the
[Tour Request Capability](index.md). Discovery, headers, the status and error
codes every capability shares, signing, webhook delivery and security are on
the [REST Binding](../../rest.md) page. This page lists the tour request
operations, the tour request event webhook, their examples and the codes
specific to tour requests.

## Operations

| Operation | Method | Endpoint | Description |
|---|---|---|---|
| [Create Tour Request](index.md#create-tour-request) | `POST` | `/tour-requests` | Ask to tour the unit. |
| [Get Tour Request](index.md#get-tour-request) | `GET` | `/tour-requests/{id}` | Get the current-state snapshot of a tour request. |
| [Add Conversation Entry](index.md#add-conversation-entry) | `POST` | `/tour-requests/{id}/conversation` | Send a Renter reply to the Landlord. Requires the `conversation` extension. |

The Agent cannot confirm, move or cancel a tour; the Renter does that on the
tour page at `permalink_url` or through the Provider's other channels. The
Provider sends the [Tour Request Event Webhook](#tour-request-event-webhook) to
the Agent's `webhook_url` for the events the
[Tour Request Capability](index.md#events) lists.

## Examples

The examples use the Provider and Agent profiles below. Each example stands
alone. Signature values are placeholders; `Content-Digest` values are the
SHA-256 of the bodies as shown. Some examples leave out unchanged optional
fields to stay short; a real response always carries the whole resource.

### Profiles

<!-- ucp:example schema=ucp:profile def=business_schema -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.openrental.leasing": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/",
          "transport": "rest",
          "schema": "https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json",
          "endpoint": "https://api.example.com/openrental"
        }
      ]
    },
    "capabilities": {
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
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json",
          "extends": "dev.openrental.leasing.tour_request"
        }
      ],
      "dev.openrental.leasing.conversation": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/conversation/",
          "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json",
          "extends": "dev.openrental.leasing.tour_request"
        }
      ]
    },
    "payment_handlers": {}
  },
  "keys": [
    {
      "kid": "example-2026-11",
      "kty": "EC",
      "crv": "P-256",
      "x": "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
      "y": "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0",
      "alg": "ES256",
      "use": "sig"
    }
  ]
}
```

Annotations on the example:

- `services["dev.openrental.leasing"][0].endpoint` is the base URL, so Create
  Tour Request is `POST https://api.example.com/openrental/tour-requests`.
- `move` carries the Renter's move-in date. Tour availability is optional.
  With the Tour Booking extension the Agent sends time windows; otherwise the
  Landlord proposes a time in `slot`, and a Provider that collects availability
  adds it through a [provider extension](../../provider-extensions.md).
- `conversation` is active on tour requests, so the conversation endpoint
  exists and Landlord replies arrive as events.
- `keys` holds the public keys the Provider signs responses and webhooks with.

Agents advertise where they receive tour request events in their own profile,
the one named in `UCP-Agent`, as the tour request capability's `config`:

<!-- ucp:example schema=ucp:profile def=platform_schema -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.openrental.leasing": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/",
          "transport": "rest",
          "schema": "https://openrental.dev/services/2026-12-01/leasing/rest.openapi.json"
        }
      ]
    },
    "capabilities": {
      "dev.openrental.leasing.tour_request": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/tour-request/",
          "schema": "https://openrental.dev/schemas/2026-12-01/tour_request.json",
          "config": {
            "webhook_url": "https://agent.example/openrental/webhooks/tour-requests"
          }
        }
      ],
      "dev.openrental.leasing.move": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json"
        }
      ],
      "dev.openrental.leasing.conversation": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/conversation/",
          "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json"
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
      "x": "WbbXwVYGdJoP4Xm3qCkGvBRcRvKtEfXDbWvPzpPS8LA",
      "y": "4QIyZE_MGs-H5DNP7KTCDtqTPKCcSb5WS3bP1A4XoEw",
      "alg": "ES256",
      "use": "sig"
    }
  ]
}
```

### Create Tour Request

**Request**

<!-- ucp:example schema=tour_request op=create direction=request extensions=move -->
```http
POST /openrental/tour-requests HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 8f9e0d1c-2b3a-4495-8687-a9b0c1d2e3f4
Request-Id: 7f8091a2-b3c4-4d5e-a6f7-08192a3b4c5d
Content-Digest: sha-256=:EejYpVn/StVwjJeZpDRj2eBjav9xC4OQ6QMPCkRV6ds=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:TgzC1MJ7lWRXhwAt9jUPx+mF6YI5xM0i0LfNCotobMexKuOTKcmvaVqFn34NlBhouEjRIa5smx25nb/OYsfv7Q==:

{
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4127 Elm St, Unit 4B, to arrange a tour.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-tour-20261116-0009"
  },
  "move": {
    "move_in_date": "2027-01-01"
  }
}
```

**Response**

<!-- ucp:example schema=tour_request direction=response extensions=move,conversation -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 7f8091a2-b3c4-4d5e-a6f7-08192a3b4c5d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD8B4N6C",
  "status": "requested",
  "permalink_url": "https://www.example.com/tours/ort_01JD8B4N6C",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4127 Elm St, Unit 4B, to arrange a tour.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-tour-20261116-0009"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "conversation": {
    "entries": []
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

Annotations on the example:

- `201 Created` marks a new tour request.
- `requested` means the Provider accepted the request and will deliver it to
  the Landlord, who has not proposed a time yet.
  With Tour Booking, a create can return `confirmed` with `slot` instead.
- `permalink_url` is the tour page where the Renter confirms, moves or cancels
  the tour. It is required once the tour is `proposed`.
- `renter` carries `first_name` and an `email` the consent allows. Without a
  contact the consent allows, the create is refused.
- A tour request starts with no conversation entries.
- To ask for a tour for one of its own applications at this Provider, the Agent
  adds `application_id`. An application that is not the Agent's, or is for
  another listing, refuses the create with an `invalid` message on
  `$.application_id`.

**Error Response**

The listing is no longer published, so no tour request is created:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 7f8091a2-b3c4-4d5e-a6f7-08192a3b4c5d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "listing_unavailable",
      "path": "$.listing.url",
      "content": "This listing is no longer published.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://www.example.com/listings/4127-elm-st-unit-4b"
}
```

### Get Tour Request

**Request**

```http
GET /openrental/tour-requests/ort_01JD8B4N6C HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Request-Id: 8091a2b3-c4d5-4e6f-87a8-192a3b4c5d6e
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:dY5SahOQZ1sEgfamrf3K8OXZHrwVMXYZhXmaoFPbHsopeE+deF/Or5T43cvJST7LkM5FT58rffvXqcGoNUTJUg==:
```

**Response**

<!-- ucp:example schema=tour_request direction=response extensions=move,conversation -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 8091a2b3-c4d5-4e6f-87a8-192a3b4c5d6e

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD8B4N6C",
  "status": "proposed",
  "permalink_url": "https://www.example.com/tours/ort_01JD8B4N6C",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4127 Elm St, Unit 4B, to arrange a tour.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-tour-20261116-0009"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "slot": {
    "start": "2026-11-21T10:00:00-06:00",
    "end": "2026-11-21T10:30:00-06:00"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD8F",
        "from": "landlord",
        "content": "Saturday at 10 works. Please use the side gate.",
        "created_at": "2026-11-17T15:10:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-17T15:10:00Z"
}
```

Annotations on the example:

- `proposed` carries `slot`, as RFC 3339 date-times with the listing's time
  zone offset, and `permalink_url`. The Renter confirms on that page. The
  Agent has no operation for it.

**Not Found**

An unknown tour request, or one another Agent created, is a business outcome:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 8091a2b3-c4d5-4e6f-87a8-192a3b4c5d6e

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "not_found",
      "content": "Tour request not found.",
      "severity": "unrecoverable"
    }
  ]
}
```

### Add Conversation Entry

The Agent sends a Renter reply that the Renter approved. The response is the
whole tour request.

**Request**

<!-- ucp:example schema=conversation_entry_request -->
```http
POST /openrental/tour-requests/ort_01JD8B4N6C/conversation HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: c1d2e3f4-a5b6-4c7d-8e9f-a0b1c2d3e4f5
Request-Id: 91a2b3c4-d5e6-4f70-8192-a3b4c5d6e7f8
Content-Digest: sha-256=:U/C+Stq9z/95+9ERTqO8CycLwu+MhBtCYPxhb68oP6U=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:dCW+ApkBO92r+ii9NQXxeXq85Nu9jVPrKo1BK3Uaab1gScQ5+etE7rs6Zt/kFxeH8yTJBHJQTqCXsrDjVxA5qA==:

{
  "content": "Thank you. Is there street parking near the side gate?"
}
```

**Response**

<!-- ucp:example schema=tour_request direction=response extensions=move,conversation -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 91a2b3c4-d5e6-4f70-8192-a3b4c5d6e7f8

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD8B4N6C",
  "status": "proposed",
  "permalink_url": "https://www.example.com/tours/ort_01JD8B4N6C",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4127 Elm St, Unit 4B, to arrange a tour.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "slot": {
    "start": "2026-11-21T10:00:00-06:00",
    "end": "2026-11-21T10:30:00-06:00"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD8F",
        "from": "landlord",
        "content": "Saturday at 10 works. Please use the side gate.",
        "created_at": "2026-11-17T15:10:00Z"
      },
      {
        "id": "cve_01JD8K",
        "from": "renter",
        "content": "Thank you. Is there street parking near the side gate?",
        "created_at": "2026-11-17T16:02:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-17T16:02:00Z"
}
```

Annotations on the example:

- A Renter entry does not change `status`.
- A `canceled` or `completed` tour request answers `409 Conflict` with
  `invalid_state`.
- A Provider where `conversation` is not active on tour requests answers
  `200 OK` with an [error response](../../reference.md#error-response) and code
  `capabilities_incompatible`.

### Tour Request Event Webhook

The Provider posts the full tour request to the Agent's `webhook_url` when it
creates a tour request for an applicant, on every status change, on every change
of `slot`, and on every Landlord conversation entry. The body is a current-state
snapshot, never a delta. Event identity and time are the
`Webhook-Id` and `Webhook-Timestamp` headers; the `UCP-Agent` header names the
Provider profile.

**Request**

<!-- ucp:example schema=tour_request direction=response extensions=move,conversation -->
```http
POST /openrental/webhooks/tour-requests HTTP/1.1
Host: agent.example
Content-Type: application/json
UCP-Agent: profile="https://www.example.com/.well-known/ucp"
Webhook-Id: 4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d
Webhook-Timestamp: 1795014000
Content-Digest: sha-256=:3oEbvN1d3AR8gzKwpXwapa0ZIUdYgnrkjNaMMMV9Cog=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "content-digest" "content-type" "webhook-id" "webhook-timestamp");created=1795014000;keyid="example-2026-11"
Signature: sig1=:SSPisixxIQEjL6/HWs2Edqb1kqwNzVoPC0UM9YyR3A6zbu+eQnBfLrvjsqnUbIdqYM88ovocoHYHZSm/v/U8XQ==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ort_01JD8B4N6C",
  "status": "confirmed",
  "permalink_url": "https://www.example.com/tours/ort_01JD8B4N6C",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move-in date with the landlord of 4127 Elm St, Unit 4B, to arrange a tour.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "slot": {
    "start": "2026-11-21T10:00:00-06:00",
    "end": "2026-11-21T10:30:00-06:00"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD8F",
        "from": "landlord",
        "content": "Saturday at 10 works. Please use the side gate.",
        "created_at": "2026-11-17T15:10:00Z"
      },
      {
        "id": "cve_01JD8K",
        "from": "renter",
        "content": "Thank you. Is there street parking near the side gate?",
        "created_at": "2026-11-17T16:02:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-18T15:00:00Z"
}
```

**Response**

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

Annotations on the example:

- The Renter confirmed the proposed slot on the Provider's site, so the status
  is now `confirmed`.
- When the Landlord schedules a showing with an applicant, the Provider can
  create the tour request itself. It sends this webhook with a new `id` and the
  `application_id`, and the Agent accepts it only when `application_id` names
  one of its own applications at that Provider, and answers `404` otherwise.
- Any `2xx` acknowledges the event, and the `ucp` body is optional.
  [Acknowledgement](../../signatures.md#acknowledgement) says when the Provider
  retries.

## Status Codes

For tour requests, these status codes mean:

| Status Code | Description |
|---|---|
| `200 OK` | The body is the tour request, or an [error response](../../reference.md#error-response) when no tour request was created or exists for this Agent, or the `conversation` extension is not active. |
| `201 Created` | A new tour request or conversation entry was created. |
| `409 Conflict` | Idempotency key reuse, a request still in progress, or a conversation entry on a `canceled` or `completed` tour request (`invalid_state`). |

Every other status code has the meaning given in
[Status Codes](../../rest.md#status-codes).

## Error Responses

### Transport Errors

`invalid_state` has this case on tour requests. Every other transport error code
has the meaning given in [Transport Errors](../../rest.md#transport-errors).

| Code | HTTP | Description |
|---|---|---|
| `invalid_state` | 409 | The tour request is `canceled` or `completed`, so it takes no conversation entry (OpenRental addition). |

### Business Outcomes

A tour request cannot be changed by the Agent after it is created:

- A create with a `missing` or `invalid` required field, an `invalid`
  `application_id`, or a `renter` without `first_name` or a contact the consent
  allows is refused with an
  [error response](../../reference.md#error-response), and nothing reaches the
  Landlord. The Agent fixes the field and creates the tour request again with a
  new `Idempotency-Key`.
- When the listing becomes unavailable, the Provider cancels an open tour
  request with `canceled_by` set to `landlord` and a `listing_unavailable`
  message, and sends an event.
- A wrong value in another optional field, such as a tour booking window that
  ends before it starts, is dropped and answered with an `invalid` `warning`;
  the tour request is still created.
- A top-level field that is neither core nor from an active extension is dropped
  and answered with an `info` message `field_ignored`.

A create whose `application_id` is not one of the Agent's applications at this
Provider:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "invalid",
      "path": "$.application_id",
      "content": "This application is not one of yours at this provider.",
      "severity": "recoverable"
    }
  ]
}
```

When no tour request can be created or found, the outcome is an
[error response](../../reference.md#error-response): `listing_unavailable` or
`request_refused` on create (see [Create Tour Request](#create-tour-request)
and [Screening](index.md#screening)), `not_found` on get
(see [Get Tour Request](#get-tour-request)), and `capabilities_incompatible` for
a conversation entry where `conversation` is not active on tour requests:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.tour_request": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "capabilities_incompatible",
      "content": "The conversation extension is not active on tour requests at this Provider.",
      "severity": "unrecoverable"
    }
  ]
}
```

## Capability Rules

These rules apply to tour requests in addition to the
[REST Binding](../../rest.md). Each links to the section that defines it.

- **Tour page**: `permalink_url` lets anyone who holds it act for the Renter without a sign-in. The
  Agent gives it only to the Renter and never opens it to act there
  ([Tour Page](index.md#tour-page)).
- **Provider-created tours**: A tour request the Provider created for an
  applicant belongs to the Agent whose application its `application_id` names.
  That Agent accepts its webhook and can get it; any other Agent gets
  `not_found` ([Tours and Applications](index.md#tours-and-applications)).
- **Consent**: A tour request's consent never covers an application. An
  application session started from a tour carries its own `consent`
  ([Consent](../../index.md#consent)).
- **Reconciliation**: The Agent gets tour requests in `requested`, `proposed`
  or `confirmed` about once a day as a safety net for missed webhooks, and can
  stop once a tour request is `canceled` or `completed`
  ([Tour Endings](index.md#tour-endings)).

See the [Tour Request Capability](index.md) for capability-level requirements
that apply across all transports.
