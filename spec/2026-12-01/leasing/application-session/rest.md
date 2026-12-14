# Application Session Capability - REST Binding

This document specifies the REST binding for the
[Application Session Capability](index.md). Discovery, headers, the status and
error codes every capability shares, signing, webhooks and security are on the
[REST Binding](../../rest.md) page. This page lists the session operations,
their examples and the codes specific to sessions.

## Operations

| Operation | Method | Endpoint | Description |
|---|---|---|---|
| [Create Application Session](index.md#create-application-session) | `POST` | `/application-sessions` | Create a draft application for one listing. |
| [Get Application Session](index.md#get-application-session) | `GET` | `/application-sessions/{id}` | Get the current-state snapshot of a session. |
| [Update Application Session](index.md#update-application-session) | `PUT` | `/application-sessions/{id}` | Replace the session with a full replacement body. |
| [Complete Application Session](index.md#complete-application-session) | `POST` | `/application-sessions/{id}/complete` | Submit the application to the Landlord. |
| [Cancel Application Session](index.md#cancel-application-session) | `POST` | `/application-sessions/{id}/cancel` | Abandon a session that has not been completed. |

## Examples

The examples use the Provider profile below and an Agent whose profile is at
`https://agent.example/.well-known/ucp`. The Agent declares Move and Household
but not Rental History or Vehicles, so only Move and Household are active on
these sessions. Signature values are placeholders; `Content-Digest` values are
the SHA-256 of the bodies as shown. Some examples leave out unchanged optional
fields to stay short; a real response always carries the whole resource.

### Provider Profile

A Provider that offers `dev.openrental.leasing.application_session` also offers
`dev.openrental.leasing.application`, because a completed session creates an
application (see [Capabilities](../../index.md#capabilities)).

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
      "dev.openrental.leasing.move": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/move/",
          "schema": "https://openrental.dev/schemas/2026-12-01/move.json",
          "extends": "dev.openrental.leasing.application_session"
        }
      ],
      "dev.openrental.leasing.household": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/household/",
          "schema": "https://openrental.dev/schemas/2026-12-01/household.json",
          "extends": "dev.openrental.leasing.application_session"
        }
      ],
      "dev.openrental.leasing.rental_history": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/rental-history/",
          "schema": "https://openrental.dev/schemas/2026-12-01/rental_history.json",
          "extends": "dev.openrental.leasing.application_session"
        }
      ],
      "dev.openrental.leasing.vehicles": [
        {
          "version": "2026-12-01",
          "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/vehicles/",
          "schema": "https://openrental.dev/schemas/2026-12-01/vehicles.json",
          "extends": "dev.openrental.leasing.application_session"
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
  Application Session is `POST https://api.example.com/openrental/application-sessions`.
- `move`, `household`, `rental_history` and `vehicles` extend application
  sessions. Household, Rental History and Vehicles exist only on sessions; this
  Provider also narrows Move to sessions, so the Agent sends a move-in date on
  no other resource here.
- `keys` holds the public keys the Provider signs responses and webhooks with.
- `payment_handlers` is empty: OpenRental carries no payments. The Renter pays
  any application fee on the Provider's site.

### Create Application Session

The Agent sends what it knows. The Renter's phone number is missing, so the
Provider stores the session as `incomplete` and says what is missing. The
listing charges an application fee, so the Provider also announces it with a
`fee_required` warning.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=move,household -->
```http
POST /openrental/application-sessions HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 6f1c9d2e-8a4b-4c7d-9e3f-1a2b3c4d5e6f
Request-Id: 0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d
Content-Digest: sha-256=:Ishd3NgZYLP5ABvR7pHo1D4ecEKL6hMW9H15z2mb/iA=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:deZ2UibtG9qWMp+457aK9SW4V8VNcsyZj0zvbmV1RNrfcJU8d7vBH2YcFKUrgBgZ7f8+jmnDaapqQPFiXlKp7A==:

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
  "message": "I'd like to apply for 4B. I work nearby and can move in on January 1.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_2", "role": "occupant", "age_group": "minor" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ]
}
```


**Response**

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 201 Created
Content-Type: application/json
Request-Id: 0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "incomplete",
  "messages": [
    {
      "type": "error",
      "code": "missing",
      "path": "$.renter.phone_number",
      "content": "A phone number is required before this application can be completed.",
      "severity": "recoverable"
    },
    {
      "type": "warning",
      "code": "fee_required",
      "content": "This listing charges a $35 application fee. After you submit, you pay it on our site before the application reaches the landlord."
    },
    {
      "type": "warning",
      "code": "dev.openrental.leasing.policy.fair_housing",
      "path": "$.listing",
      "presentation": "disclosure",
      "content": "We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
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
  "message": "I'd like to apply for 4B. I work nearby and can move in on January 1.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_2", "role": "occupant", "age_group": "minor" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "policies": [
    {
      "type": "dev.openrental.leasing.policy.fair_housing",
      "description": {
        "plain": "We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
      },
      "url": "https://www.example.com/fair-housing"
    }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```


Annotations on the example:

- `201 Created` marks a new session.
- The `missing` error is `recoverable`: the Agent asks the Renter for the value
  and sends an update.
- The fair housing warning has `presentation: disclosure`, so the Agent shows it
  to the Renter and does not hide it.
- `expires_at` is 6 hours after the last update.
- There is no `continue_url`: it appears only when Complete answers
  `requires_escalation`.

**Error Response**

The listing has been rented, so no session is created:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 0b7e4c1a-2d3f-4a5b-8c6d-7e8f9a0b1c2d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }]
    }
  },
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


### Update Application Session

Update Application Session is a
[full replacement](index.md#update-application-session): the body carries every
field the session keeps, including fields the Provider prefilled from a tour
request, and anything left out is cleared. Response-only fields such as `id`,
`status`, `messages` and `links` are not sent, and neither are the create-only
`listing` and `tour_request_id`: the Provider keeps their stored values and
answers either one, if sent, with a `field_ignored` info message.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=move,household -->
```http
PUT /openrental/application-sessions/ors_01JD7Q4K8M HTTP/1.1
Host: api.example.com
Content-Type: application/json
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 2c4e6a8b-0d1f-4a3c-9e5b-7d9f1b3d5f70
Request-Id: 3a5c7e9f-1b2d-4e4f-8a6b-9c0d1e2f3a4b
Content-Digest: sha-256=:MP54s9Ai7vW1MiHov0uD4z672jn3/+XxvO5Aq0f08zA=:
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key" "content-digest" "content-type");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:3u7Vo8qm3/mC121fhPbR+8xIkSMmS12mWOkbR7l+Vg9lkZpntF+I7Vm55ebnmoiNTzDh0IZTqbZ+XFk5i59mQw==:

{
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "message": "I'd like to apply for 4B. I work nearby and can move in on January 1.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_2", "role": "occupant", "age_group": "minor" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ]
}
```


**Response**

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 3a5c7e9f-1b2d-4e4f-8a6b-9c0d1e2f3a4b

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "ready_for_complete",
  "messages": [
    {
      "type": "warning",
      "code": "fee_required",
      "content": "This listing charges a $35 application fee. After you submit, you pay it on our site before the application reaches the landlord."
    },
    {
      "type": "warning",
      "code": "dev.openrental.leasing.policy.fair_housing",
      "path": "$.listing",
      "presentation": "disclosure",
      "content": "We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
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
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "message": "I'd like to apply for 4B. I work nearby and can move in on January 1.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_2", "role": "occupant", "age_group": "minor" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "policies": [
    {
      "type": "dev.openrental.leasing.policy.fair_housing",
      "description": {
        "plain": "We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
      },
      "url": "https://www.example.com/fair-housing"
    }
  ],
  "expires_at": "2026-11-17T02:01:35Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:01:35Z"
}
```


### Complete Application Session

Complete submits the application to the Landlord. The request has no body, so
it carries no `Content-Type` or `Content-Digest`, and the signature covers no
body components.

**Request**

```http
POST /openrental/application-sessions/ors_01JD7Q4K8M/complete HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 9d8c7b6a-5f4e-4d3c-a2b1-0f9e8d7c6b5a
Request-Id: 5e6f7a8b-9c0d-4e1f-b2a3-c4d5e6f7a8b9
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:MJRZYO7J/m+kU7PwCtfU3xazoLBQwR2qDwc5a6iBraUua0bvULUbXxKMIdZeGU+CRDlX3eF5pXslDIRp6no2uQ==:
```


**Response**

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 5e6f7a8b-9c0d-4e1f-b2a3-c4d5e6f7a8b9
Content-Digest: sha-256=:cvML2P0+gtM1fS0hthwLyFRdXbTVC4UZKfnqjMfoFd8=:
Signature-Input: sig1=("@status" "content-digest" "content-type");keyid="example-2026-11"
Signature: sig1=:wXrlPSvHb/51Guxf86X8MtgKn4hOWURdqG+ltSKYRkB68mSaiOkh2lSxqU69Dy4hh3ygUStAj/Zz0vIKs9zK4w==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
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
    "phone_number": "+15125550142"
  },
  "message": "I'd like to apply for 4B. I work nearby and can move in on January 1.",
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "move": {
    "move_in_date": "2027-01-01"
  },
  "occupants": [
    { "id": "occ_1", "role": "primary", "age_group": "adult" },
    { "id": "occ_2", "role": "occupant", "age_group": "minor" }
  ],
  "pets": [
    { "type": "cat", "count": 1 }
  ],
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "policies": [
    {
      "type": "dev.openrental.leasing.policy.fair_housing",
      "description": {
        "plain": "We do not discriminate on the basis of race, color, religion, sex, disability, familial status or national origin."
      },
      "url": "https://www.example.com/fair-housing"
    }
  ],
  "application": {
    "id": "ora_01JD9X2P5R",
    "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
    "label": "Application A-20581"
  },
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:02:00Z"
}
```


Annotations on the example:

- `completed` is terminal and immutable, so `expires_at` is omitted.
- `application` is the confirmation of the application the session created. The
  Agent reads it with [Get Application](../application/rest.md#get-application).
- The response is signed, because a completion response is the Provider's
  record that the application was submitted.

**Escalation Response**

The Provider charges an application fee that only the Renter can pay. It
announced the fee as a `fee_required` warning on create and update. Complete
answers with a handoff, and the Agent gives the Renter `continue_url`:

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 5e6f7a8b-9c0d-4e1f-b2a3-c4d5e6f7a8b9
Content-Digest: sha-256=:nRr4XI/32YqAp6Mf3eTVCEeDOKAdyPFpDWiFruCv8PI=:
Signature-Input: sig1=("@status" "content-digest" "content-type");keyid="example-2026-11"
Signature: sig1=:0qFaYEzKJ8cJ8xYiGDLUOwVbtoASpNgapjK+reY98ZvQOhiaOdMQi8bWP/1H8Y/ZAdFvBkgs+bI97R7p4ZAyOQ==:

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "requires_escalation",
  "messages": [
    {
      "type": "error",
      "code": "fee_required",
      "content": "Pay the $35 application fee to finish your application.",
      "severity": "requires_buyer_review"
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
    "email": "maya.chen@example.com",
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "continue_url": "https://www.example.com/apply/ors_01JD7Q4K8M/fee",
  "expires_at": "2026-11-17T02:02:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:02:00Z"
}
```


### Get Application Session

**Request**

```http
GET /openrental/application-sessions/ors_01JD7Q4K8M HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Request-Id: 7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:k7EMdFj4JjkZOQQACTRwrGCRKRIXpeeyz1eWPQuf4ylAXsHpr8JCPD4FauPBPrx0OEaDFPDuUc7tFq4X7w2hHw==:
```


**Response**

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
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
    "phone_number": "+15125550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "client_reference": {
    "id": "agent-app-20261116-0042"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "application": {
    "id": "ora_01JD9X2P5R",
    "permalink_url": "https://www.example.com/renter/applications/ora_01JD9X2P5R",
    "label": "Application A-20581"
  },
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:02:00Z"
}
```


**Not Found**

An unknown session, or one another Agent created, is a business outcome:

<!-- ucp:example schema=ucp:common/types/error_response -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d

{
  "ucp": {
    "version": "2026-08-25",
    "status": "error",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }]
    }
  },
  "messages": [
    {
      "type": "error",
      "code": "not_found",
      "content": "Application session not found.",
      "severity": "unrecoverable"
    }
  ]
}
```


### Cancel Application Session

Cancel abandons a session that has not been completed. The Landlord never sees
it. The request has no body.

**Request**

```http
POST /openrental/application-sessions/ors_01JD7R9V3H/cancel HTTP/1.1
Host: api.example.com
UCP-Agent: profile="https://agent.example/.well-known/ucp"
Idempotency-Key: 4b3a2918-0f7e-4d6c-95b4-a3928170f6e5
Request-Id: 9c0d1e2f-3a4b-4c5d-9e6f-7a8b9c0d1e2f
Signature-Input: sig1=("@method" "@authority" "@path" "ucp-agent" "idempotency-key");created=1794859200;keyid="agent-2026-11"
Signature: sig1=:0pnZ/z4knumbcmBmOdso5NBkqzFpKhJJ+ub+UbXWT7OfhOh/jiCfs5ncAEQKEKWgtA+uDxnTaMqIPY57VMhSQg==:
```


**Response**

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```http
HTTP/1.1 200 OK
Content-Type: application/json
Request-Id: 9c0d1e2f-3a4b-4c5d-9e6f-7a8b9c0d1e2f

{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7R9V3H",
  "status": "canceled",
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
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": false,
      "calls": false
    }
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:05:00Z"
}
```

## Status Codes

For application sessions, these status codes mean:

| Status Code | Description |
|---|---|
| `200 OK` | The body is the session, possibly with `messages`, or an [error response](../../reference.md#error-response) when no session was created or exists for this Agent. |
| `201 Created` | A new session was created. |
| `409 Conflict` | Idempotency key reuse, a request still in progress, or an operation the session's status does not allow (`invalid_state`). |

Every other status code has the meaning given in
[Status Codes](../../rest.md#status-codes).

## Error Responses

### Transport Errors

`invalid_state` has these cases on application sessions. Every other transport
error code has the meaning given in
[Transport Errors](../../rest.md#transport-errors).

| Code | HTTP | Description |
|---|---|---|
| `invalid_state` | 409 | The session's status does not allow the operation: an update of a session that is not `incomplete` or `ready_for_complete`, a complete of an `incomplete` or `canceled` session, or a cancel of a `complete_in_progress` or `completed` session (OpenRental addition). A complete of a `complete_in_progress`, `requires_escalation` or `completed` session and a cancel of a `canceled` one return the session unchanged with `200` ([Repeated Commands](../../reference.md#repeated-commands)). |

Updating a completed session:

<!-- ucp:example schema=error -->
```http
HTTP/1.1 409 Conflict
Content-Type: application/json
Request-Id: 3a5c7e9f-1b2d-4e4f-8a6b-9c0d1e2f3a4b

{
  "code": "invalid_state",
  "content": "Application session ors_01JD7Q4K8M is completed and can no longer be updated."
}
```

### Business Outcomes

When a session exists, the business outcome is the session with `messages`:

- `missing` and `invalid` errors are `recoverable`: the Agent fixes the value
  and sends an update.
- A step only the Renter can take is a `warning` before Complete.
  `requires_buyer_input` and `requires_buyer_review` errors appear only when
  Complete answers `requires_escalation`, together with `continue_url`.
- A top-level field that is neither core nor from an active extension is
  dropped and answered with an `info` message `field_ignored`, and so is a
  create-only field sent on an update.
- When the listing has become unavailable, an update, complete or get returns
  the session as `canceled` with a `listing_unavailable` message.

A session stored with a wrong value and a dropped field:

<!-- ucp:example schema=application_session direction=response extensions=move,household -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.move": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.household": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_01JD7Q4K8M",
  "status": "incomplete",
  "messages": [
    {
      "type": "error",
      "code": "invalid",
      "path": "$.move.move_in_date",
      "content": "The move-in date is before the date the unit is available (2026-12-15).",
      "severity": "recoverable"
    },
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
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my name, contact details, move and household details with the landlord of 4127 Elm St, Unit 4B, so they can review my application.",
    "contact": {
      "email": true,
      "sms": true,
      "calls": false
    }
  },
  "move": {
    "move_in_date": "2026-12-01"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://www.example.com/terms" },
    { "type": "privacy_policy", "url": "https://www.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

When no session can be created or found, the outcome is an
[error response](../../reference.md#error-response): `listing_unavailable` on
create (see [Create Application Session](#create-application-session)) and
`not_found` on get (see [Get Application Session](#get-application-session)).

## Capability Rules

These rules apply to application sessions in addition to the
[REST Binding](../../rest.md). Each links to the section that defines it.

- **Full replacement**: Update Application Session is a `PUT` with the whole
  session, except the create-only `listing` and `tour_request_id`
  ([Update Application Session](index.md#update-application-session)).
- **Complete in progress**: A `complete_in_progress` session is followed with
  Get Application Session, never by calling Complete again. A Complete that got
  no response may be resent with the same `Idempotency-Key`; a session Complete
  already moved comes back unchanged
  ([Complete Application Session](index.md#complete-application-session)).
- **Signed completion**: A Complete Application Session response carries a
  response signature, which the Agent keeps as evidence of the submission
  ([Response Signing](../../signatures.md#response-signing)).
- **Handoff**: A session carries `continue_url` only when `status` is
  `requires_escalation`, and the Agent gives it to the Renter
  ([Continue URL](../../index.md#continue-url)).

See the [Application Session Capability](index.md) for capability-level
requirements that apply across all transports.
