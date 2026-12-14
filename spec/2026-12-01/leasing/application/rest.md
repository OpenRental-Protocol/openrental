# Application Capability - REST Binding

This document specifies the REST binding for the
[Application Capability](index.md). Discovery, headers, the status and error
codes every capability shares, signing, webhook delivery and security are on
the [REST Binding](../../rest.md) page. This page lists the application
operations, the application event webhook, their examples and the codes
specific to applications.

## Operations

| Operation | Method | Endpoint | Description |
|---|---|---|---|
| [Get Application](index.md#get-application) | `GET` | `/applications/{id}` | Get the current-state snapshot of an application. |
| [Withdraw Application](index.md#withdraw-application) | `POST` | `/applications/{id}/withdraw` | Withdraw the application on the Renter's behalf. |
| [Add Conversation Entry](index.md#add-conversation-entry) | `POST` | `/applications/{id}/conversation` | Send a Renter reply to the Landlord. Requires the `conversation` extension. |

The Provider sends the [Application Event Webhook](#application-event-webhook)
to the Agent's `webhook_url` for the events the
[Application Capability](index.md#events) lists.

## Examples

The examples use the Provider and Agent profiles below. Each example stands
alone. Signature values are placeholders; `Content-Digest` values are the
SHA-256 of the bodies as shown. Some examples leave out unchanged optional
fields to stay short; a real response always carries the whole resource.

### Profiles

An application is created only by completing an application session, so a
Provider that offers `dev.openrental.leasing.application` also offers
`dev.openrental.leasing.application_session`:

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
      "dev.openrental.leasing.conversation": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/conversation/",
          "schema": "https://openrental.dev/schemas/2026-12-01/conversation.json",
          "extends": "dev.openrental.leasing.application"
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

- `services["dev.openrental.leasing"][0].endpoint` is the base URL, so Get
  Application is `GET https://api.example.com/openrental/applications/{id}`.
- `conversation` lists only `application` in `extends`, so the conversation
  endpoint exists on applications at this Provider and on no other resource.
- `keys` holds the public keys the Provider signs responses and webhooks with.

An Agent advertises where it receives application events in the `config` of
the application capability in its own profile, the one named in `UCP-Agent`:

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
          "config": {
            "webhook_url": "https://agent.example/openrental/webhooks/applications"
          }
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

### Get Application

**Request**

```http
GET /openrental/applications/ora_01JD9X2P5R HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Request-Id: 1f2e3d4c-5b6a-4978-8a7b-6c5d4e3f2a1b
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:e7IP42VCrBDTwulZ77Ot5gU+Ijtw8aVEN2WPtiSL0ob9eoB8oeV9JMCz1dRuZDyRv7ecExv33NvagIW33WJhRg==:
```

**Response**

<!-- ucp:example schema=application direction=response extensions=conversation -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 1f2e3d4c-5b6a-4978-8a7b-6c5d4e3f2a1b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "under_review",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JDA3",
        "from": "landlord",
        "content": "Thanks for applying. When does your current lease end?",
        "created_at": "2026-11-17T18:20:00Z"
      },
      {
        "id": "cve_01JDA7",
        "from": "renter",
        "content": "It ends December 31, so January 1 works for me.",
        "created_at": "2026-11-17T19:02:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-17T19:02:00Z"
}
```

Annotations on the example:

- `status` is the Landlord's current view. `approved` and `declined` can still
  change; only `withdrawn` is final.
- `application_session_id` names the session the application was completed
  from.
- `conversation` is present because the `conversation` extension is active on
  applications; entries are oldest first.
- `permalink_url` is the Provider page where the Renter sees the application.

**Not Found**

An unknown application, or one created through another Agent's session, is a
business outcome:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 1f2e3d4c-5b6a-4978-8a7b-6c5d4e3f2a1b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "not_found",
      "content": "Application not found.",
      "severity": "unrecoverable"
    }
  ]
}
```

### Withdraw Application

Withdraw ends the application on the Renter's behalf. The request has no body,
so it carries no `Content-Type` or `Content-Digest`.

**Request**

```http
POST /openrental/applications/ora_01JD9X2P5R/withdraw HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 8e7d6c5b-4a39-4281-9f0e-d1c2b3a49586
Request-Id: 2a3b4c5d-6e7f-4809-9a1b-2c3d4e5f6a7b
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:OTcK/NfYbzSNSOLwN352yUAXUdQW5CF8dwZxOB4r4LYbcM3+p7DzOePOdPmBPv+DAxMDeuk9e8q/vltYJIFj5g==:
```

**Response**

<!-- ucp:example schema=application direction=response extensions=conversation -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 2a3b4c5d-6e7f-4809-9a1b-2c3d4e5f6a7b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "withdrawn",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JDA3",
        "from": "landlord",
        "content": "Thanks for applying. When does your current lease end?",
        "created_at": "2026-11-17T18:20:00Z"
      },
      {
        "id": "cve_01JDA7",
        "from": "renter",
        "content": "It ends December 31, so January 1 works for me.",
        "created_at": "2026-11-17T19:02:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-18T09:00:00Z"
}
```

Annotations on the example:

- Withdrawing a `withdrawn` application returns it unchanged with `200 OK` and
  sends no event, so a retry under a new key is harmless.
- Withdrawing a `declined` application is allowed: the Landlord's
  decision can still change, and withdrawing makes the outcome final.

### Add Conversation Entry

The Agent sends a Renter reply that the Renter approved. The request body is a
conversation entry request; the response is the whole application.

**Request**

<!-- ucp:example schema=conversation_entry_request -->
```http
POST /openrental/applications/ora_01JD9X2P5R/conversation HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 5c4b3a29-1807-4f6e-8d5c-4b3a29180f7e
Request-Id: 3b4c5d6e-7f80-4192-a3b4-c5d6e7f8091a
Content-Digest: sha-256=:fxch4o0m62/xDWClhwIyfdqFEDO0kfjP6lDlF9q+Wo8=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:zzjtwxN2v793sDoGtOEuA9BvHMxZ0fwsCwjgMsdMkR0SKRpenaU/ZXo14MutQNT8agxnHCkjIu+ALTCHqm7yvw==:

{
  "content": "It ends December 31, so January 1 works for me."
}
```

**Response**

<!-- ucp:example schema=application direction=response extensions=conversation -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 3b4c5d6e-7f80-4192-a3b4-c5d6e7f8091a

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "under_review",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JDA3",
        "from": "landlord",
        "content": "Thanks for applying. When does your current lease end?",
        "created_at": "2026-11-17T18:20:00Z"
      },
      {
        "id": "cve_01JDA7",
        "from": "renter",
        "content": "It ends December 31, so January 1 works for me.",
        "created_at": "2026-11-17T19:02:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-17T19:02:00Z"
}
```

Annotations on the example:

- `201 Created` marks the new entry. A Renter entry does not change `status`.
- A Provider where `conversation` is not active on applications answers `200 OK`
  with an [error response](../../reference.md#error-response) and code
  `capabilities_incompatible`.
- A `withdrawn` application answers `409 Conflict` with `invalid_state`.

### Application Event Webhook

The Provider posts the full application to the Agent's `webhook_url` when the
application is created, on every status change, and on every Landlord
conversation entry. The body is a current-state snapshot, never a delta. Event
identity and time are the `Webhook-Id` and `Webhook-Timestamp` headers; the
`UCP-Agent` header names the Provider profile.

**Request**

<!-- ucp:example schema=application direction=response extensions=conversation -->
```http
POST /openrental/webhooks/applications HTTP/1.1
Host: agent.example
Content-Type: application/json
UCP-Agent: profile="https://www.example.com/.well-known/ucp"
Webhook-Id: 7c6b5a49-3827-4165-9f4e-3d2c1b0a9f8e
Webhook-Timestamp: 1794939600
Content-Digest: sha-256=:MGhgAqPLAPkjeVa+IDupXv4gg5TyT8OvVHp1ml6tNFU=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "content-digest" "content-type" "webhook-id" "webhook-timestamp");created=1794939600;keyid="example-2026-11"
Signature: sig1=:KLqmMo3fU78mFz7cxklcYUkoxomX5n3i+OOf3DMrwmJdwQtcvWlQQ3PeU86YzWNyJMK8dNd8xglMmwKg3i2TlA==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.conversation": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ora_01JD9X2P5R",
  "status": "under_review",
  "application_session_id": "ors_01JD7Q4K8M",
  "listing": {
    "url": "https://www.example.com/listings/4127-elm-st-unit-4b",
    "id": "lst_4127elm",
    "unit": "4B"
  },
  "conversation": {
    "entries": [
      {
        "id": "cve_01JDA3",
        "from": "landlord",
        "content": "Thanks for applying. When does your current lease end?",
        "created_at": "2026-11-17T18:20:00Z"
      }
    ]
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
  "submitted_at": "2026-11-16T20:02:00Z",
  "created_at": "2026-11-16T20:02:00Z",
  "updated_at": "2026-11-17T18:20:00Z"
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

- The resource type follows from the webhook URL it arrived at and from the
  root capability in `ucp.capabilities`.
- The Agent answers with a `2xx` quickly and processes the event afterwards.
  The `ucp` body is optional. [Acknowledgement](../../signatures.md#acknowledgement)
  says when the Provider retries.

## Status Codes

For applications, these status codes mean:

| Status Code | Description |
|---|---|
| `200 OK` | The body is the application, or an [error response](../../reference.md#error-response) when no application exists for this Agent or the `conversation` extension is not active. |
| `201 Created` | A conversation entry was added. |
| `409 Conflict` | Idempotency key reuse, a request still in progress, or a conversation entry on a `withdrawn` application (`invalid_state`). |

Every other status code has the meaning given in
[Status Codes](../../rest.md#status-codes).

## Error Responses

### Transport Errors

`invalid_state` has this case on applications. Every other transport error code
has the meaning given in [Transport Errors](../../rest.md#transport-errors).

| Code | HTTP | Description |
|---|---|---|
| `invalid_state` | 409 | The application is `withdrawn`, so it takes no conversation entry (OpenRental addition). |

A conversation entry on a withdrawn application:

<!-- ucp:example schema=error -->
```http
HTTP/1.1 409 Conflict
Content-Type: application/json
Request-Id: 3b4c5d6e-7f80-4192-a3b4-c5d6e7f8091a

{
  "code": "invalid_state",
  "content": "Application ora_01JD9X2P5R is withdrawn and takes no further conversation entries."
}
```

### Business Outcomes

An application **MAY** carry `messages`, such as a warning the Agent shows to
the Renter. When the application does not exist for this Agent, the outcome is
an [error response](../../reference.md#error-response) with `not_found`, as in
[Get Application](#get-application).

A conversation entry sent while `conversation` is not active on applications is
also a business outcome, because the negotiated capabilities do not include it:

<!-- ucp:example schema=ucp:common/types/error_response -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.application": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "capabilities_incompatible",
      "content": "The conversation extension is not active on applications at this Provider.",
      "severity": "unrecoverable"
    }
  ]
}
```

## Capability Rules

These rules apply to applications in addition to the
[REST Binding](../../rest.md). Each links to the section that defines it.

- **Webhook check**: The Agent accepts an application webhook only when the
  application's `application_session_id` names a session the Agent created at
  the Provider that signed it, and answers `404` otherwise
  ([Webhook Verification](../../signatures.md#webhook-verification)).
- **Reconciliation**: The Agent gets `submitted` and `under_review`
  applications about once a day as a safety net for missed webhooks, and can
  stop once an application is `approved`, `declined` or `withdrawn`
  ([Guidelines](index.md#guidelines)).

See the [Application Capability](index.md) for capability-level requirements
that apply across all transports.
