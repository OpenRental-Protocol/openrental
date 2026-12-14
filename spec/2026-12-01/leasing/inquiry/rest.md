# Inquiry Capability - REST Binding

This document specifies the REST binding for the
[Inquiry Capability](index.md). Discovery, headers, the status and error codes
every capability shares, signing, webhook delivery and security are on the
[REST Binding](../../rest.md) page. This page lists the inquiry operations, the
inquiry event webhook, their examples and the codes specific to inquiries.

## Operations

| Operation | Method | Endpoint | Description |
|---|---|---|---|
| [Create Inquiry](index.md#create-inquiry) | `POST` | `/inquiries` | Send a question to the listing. |
| [Get Inquiry](index.md#get-inquiry) | `GET` | `/inquiries/{id}` | Get the current-state snapshot of an inquiry. |
| [Add Conversation Entry](index.md#add-conversation-entry) | `POST` | `/inquiries/{id}/conversation` | Send a Renter follow-up to the Landlord. Requires the `conversation` extension. |

When `conversation` is active on inquiries, the Provider sends the
[Inquiry Event Webhook](#inquiry-event-webhook) to the Agent's `webhook_url`
for the events the [Inquiry Capability](index.md#events) lists.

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
      "dev.openrental.leasing.inquiry": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/inquiry/",
          "schema": "https://openrental.dev/schemas/2026-12-01/inquiry.json"
        }
      ],
      "dev.openrental.leasing.move": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json",
          "extends": "dev.openrental.leasing.inquiry"
        }
      ],
      "dev.openrental.leasing.conversation": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/conversation/",
          "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json",
          "extends": "dev.openrental.leasing.inquiry"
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
  Inquiry is `POST https://api.example.com/openrental/inquiries`.
- With `conversation` active on inquiries, Landlord replies come back through
  the protocol. Without it, the Landlord replies to the Renter outside the
  protocol, on the channels the consent allows.
- `keys` holds the public keys the Provider signs responses and webhooks with.

Agents advertise where they receive inquiry events in their own profile, the
one named in `UCP-Agent`, as the inquiry capability's `config`. The Provider
sends inquiry events only when `conversation` is active on inquiries:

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
      "dev.openrental.leasing.inquiry": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/inquiry/",
          "schema": "https://openrental.dev/schemas/2026-12-01/inquiry.json",
          "config": {
            "webhook_url": "https://agent.example/openrental/webhooks/inquiries"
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

### Create Inquiry

**Request**

<!-- ucp:example schema=inquiry op=create direction=request extensions=move -->
```http
POST /openrental/inquiries HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d
Request-Id: 4c5d6e7f-8091-4a2b-b3c4-d5e6f7081929
Content-Digest: sha-256=:XDYVJPvBaDy79AszFyB9PjVwKLyBZnfR0b/C3MlQGyc=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:cRicbzAcR74CwbCISHvXCUUpeRUJMm+2TuR8oMZFA7ofXnsX2OPnFl3t+V/CUnGvwDjikE0FZz6wKTFC6EraQA==:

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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-inq-20261116-0017"
  },
  "move": {
    "move_in_date": "2027-01-01"
  }
}
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 4c5d6e7f-8091-4a2b-b3c4-d5e6f7081929

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD6M3T7W",
  "status": "sent",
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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-inq-20261116-0017"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD6M",
        "from": "renter",
        "content": "Is 4B still available from January 1, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      }
    ]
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

- `201 Created` marks a new inquiry.
- `sent` means the Provider accepted the question and will deliver it to the
  Landlord. With `conversation` active, the create's `message` is the first
  Renter entry.

**Error Response**

The listing is no longer published, so no inquiry is created:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 4c5d6e7f-8091-4a2b-b3c4-d5e6f7081929

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }]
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

The Provider will not pass the inquiry on, so no inquiry is created:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 2b3c4d5e-6f70-4819-a2b3-c4d5e6f70818

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "request_refused",
      "content": "We could not verify this contact, so the question was not sent.",
      "severity": "unrecoverable"
    }
  ],
  "continue_url": "https://www.example.com/listings/4127-elm-st-unit-4b"
}
```

### Get Inquiry

**Request**

```http
GET /openrental/inquiries/ori_01JD6M3T7W HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Request-Id: 5d6e7f80-91a2-4b3c-84d5-e6f708192a3b
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:XJiVhLdUWMZ4yp7Ly7zRu8qh25pe0I8QD7iObOwGzchUpDiWT7NmJgEH7v8hOyHqoXeiUm7OkqXFwyUOkYEt+w==:
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 5d6e7f80-91a2-4b3c-84d5-e6f708192a3b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD6M3T7W",
  "status": "answered",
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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-inq-20261116-0017"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD6M",
        "from": "renter",
        "content": "Is 4B still available from January 1, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      },
      {
        "id": "cve_01JD6R",
        "from": "landlord",
        "content": "Yes, it is available from January 1. One cat is fine.",
        "created_at": "2026-11-16T22:14:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T22:14:00Z"
}
```

**Not Found**

An unknown inquiry, or one another Agent created, is a business outcome:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 5d6e7f80-91a2-4b3c-84d5-e6f708192a3b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "not_found",
      "content": "Inquiry not found.",
      "severity": "unrecoverable"
    }
  ]
}
```

### Add Conversation Entry

The Agent sends a Renter follow-up that the Renter approved. The response is
the whole inquiry.

**Request**

<!-- ucp:example schema=conversation_entry_request -->
```http
POST /openrental/inquiries/ori_01JD6M3T7W/conversation HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 0a1b2c3d-4e5f-4607-8819-2a3b4c5d6e7f
Request-Id: 6e7f8091-a2b3-4c4d-95e6-f708192a3b4c
Content-Digest: sha-256=:AiRf+YtbSSbYBQnQxDQGnOKZgC8u/Y39nzihdaygLb0=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:/nzH9gp8UF8OTHH6OUHlGcKBgRf8IRTTcJeyKXoEjswvwswhsRUm2xz6tiAoKQvwDkqwzHX8kSc4mrlW6gbUqg==:

{
  "content": "Great. Is there parking for one car?"
}
```

**Response**

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 6e7f8091-a2b3-4c4d-95e6-f708192a3b4c

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD6M3T7W",
  "status": "answered",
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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD6M",
        "from": "renter",
        "content": "Is 4B still available from January 1, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      },
      {
        "id": "cve_01JD6R",
        "from": "landlord",
        "content": "Yes, it is available from January 1. One cat is fine.",
        "created_at": "2026-11-16T22:14:00Z"
      },
      {
        "id": "cve_01JD6V",
        "from": "renter",
        "content": "Great. Is there parking for one car?",
        "created_at": "2026-11-16T22:31:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T22:31:00Z"
}
```

Annotations on the example:

- A Renter entry leaves the status `answered`.
- A Provider where `conversation` is not active on inquiries answers `200 OK`
  with an [error response](../../reference.md#error-response) and code
  `capabilities_incompatible`.

### Inquiry Event Webhook

When `conversation` is active on inquiries, the Provider posts the full inquiry
to the Agent's `webhook_url` on every Landlord conversation entry. The body is a
current-state snapshot, never a delta. Event identity and time are the
`Webhook-Id` and `Webhook-Timestamp` headers; the `UCP-Agent` header names the
Provider profile.

**Request**

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```http
POST /openrental/webhooks/inquiries HTTP/1.1
Host: agent.example
Content-Type: application/json
UCP-Agent: profile="https://www.example.com/.well-known/ucp"
Webhook-Id: 2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b
Webhook-Timestamp: 1794867240
Content-Digest: sha-256=:G4AIIOAV00F220mzCHZ0ju4hcfuGQdIJ8WhPYRz8/l8=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "content-digest" "content-type" "webhook-id" "webhook-timestamp");created=1794867240;keyid="example-2026-11"
Signature: sig1=:oV6zbzhYK2hhedHsssXS5CyHd0ZLtXjBXWWGTcBhWHknjIvjNpi9JBuYlYoYrZ+GqfMzFxrncpi0hC4DSEUp7w==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD6M3T7W",
  "status": "answered",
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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD6M",
        "from": "renter",
        "content": "Is 4B still available from January 1, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      },
      {
        "id": "cve_01JD6R",
        "from": "landlord",
        "content": "Yes, it is available from January 1. One cat is fine.",
        "created_at": "2026-11-16T22:14:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T22:14:00Z"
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

- The first Landlord entry moves the inquiry from `sent` to `answered`.
- The whole conversation is resent on every event, so a missed webhook never
  leaves a gap.
- Any `2xx` acknowledges the event, and the `ucp` body is optional.
  [Acknowledgement](../../signatures.md#acknowledgement) says when the Provider
  retries.

## Status Codes

For inquiries, these status codes mean:

| Status Code | Description |
|---|---|
| `200 OK` | The body is the inquiry, or an [error response](../../reference.md#error-response) when no inquiry was created or exists for this Agent, or the `conversation` extension is not active. |
| `201 Created` | A new inquiry or conversation entry was created. |
| `409 Conflict` | Idempotency key reuse or a request still in progress. |

Every other status code has the meaning given in
[Status Codes](../../rest.md#status-codes).

## Error Responses

### Transport Errors

Inquiries use the transport errors in
[Transport Errors](../../rest.md#transport-errors). `invalid_state` does not
occur, because no inquiry status refuses an operation.

### Business Outcomes

An inquiry cannot be changed after it is sent:

- A create with a `missing` or `invalid` required field (`listing`, `message`),
  or a `renter` without `first_name` or a contact the consent allows, is
  refused with an [error response](../../reference.md#error-response), and
  nothing is sent.
- A wrong value in an optional field is dropped and answered with an `invalid`
  `warning`; the inquiry is still sent.
- A top-level field that is neither core nor from an active extension is dropped
  and answered with an `info` message `field_ignored`.

An inquiry sent with a dropped field:

<!-- ucp:example schema=inquiry direction=response extensions=move,conversation -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ori_01JD6M3T7W",
  "status": "sent",
  "messages": [
    {
      "type": "info",
      "code": "field_ignored",
      "path": "$.acme_notes",
      "content": "Not part of any active extension; not stored."
    }
  ],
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
  "message": "Is 4B still available from January 1, and are cats allowed?",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details and move plans with the landlord of 4127 Elm St, Unit 4B, so they can answer my question.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JD6M",
        "from": "renter",
        "content": "Is 4B still available from January 1, and are cats allowed?",
        "created_at": "2026-11-16T20:00:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

When no inquiry can be created or found, the outcome is an
[error response](../../reference.md#error-response): `missing` or `invalid` on a
refused create, `listing_unavailable` or `request_refused` on create (see
[Create Inquiry](#create-inquiry)) and `not_found` on get (see
[Get Inquiry](#get-inquiry)).

A conversation entry sent while `conversation` is not active on inquiries is
also a business outcome, because the negotiated capabilities do not include it:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.inquiry": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "capabilities_incompatible",
      "content": "The conversation extension is not active on inquiries at this Provider.",
      "severity": "unrecoverable"
    }
  ]
}
```

## Capability Rules

These rules apply to inquiries in addition to the
[REST Binding](../../rest.md). Each links to the section that defines it.

- **No update**: A refused create is fixed and sent again as a new Create
  Inquiry with a new `Idempotency-Key` ([Validation](index.md#validation)).
- **Events**: The Agent declares `webhook_url` for inquiries when it declares
  Conversation, and receives inquiry events only then
  ([Events](index.md#events)).

See the [Inquiry Capability](index.md) for capability-level requirements that
apply across all transports.
