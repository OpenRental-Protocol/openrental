# Employment Extension

## Overview

The Employment extension lets an Agent describe the Renter's current job, or a
job the Renter has accepted, on an application session, as a rental
application's employment history section does.

**Key features:**

- Employment status from an open vocabulary
- Employer, job title and start date

**Dependencies:**

- [Application Session Capability](../application-session/index.md)

## Discovery

Providers advertise Employment support in their profile:

```json
{
  "dev.openrental.leasing.employment": [
    {
      "version": "2026-12-01",
      "extends": "dev.openrental.leasing.application_session",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/employment/",
      "schema": "https://openrental.dev/schemas/2026-12-01/employment.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions gain a top-level
`employment` object.

### Employment

`employment` is a [closed object](../../reference.md#validation).

| Name | Type | Requirement | Description |
|---|---|---|---|
| `status` | string | Optional | The Renter's employment status. Open vocabulary; see [Status Values](#status-values). |
| `employer` | string | Optional | Employer name. Maximum 200 characters. |
| `job_title` | string | Optional | Job title. Maximum 200 characters. |
| `start_date` | string | Optional | The date the Renter started, or will start, this job, as an RFC 3339 full-date. |

## Status Values

`status` is an open vocabulary. Consumers **MUST** tolerate values they do not
recognize and show them as given.

| Value | Meaning |
|---|---|
| `employed` | Employed by someone else. |
| `self_employed` | Works for themselves. |
| `unemployed` | Not working. |
| `student` | In full-time education. |
| `retired` | Retired. |
| `other` | Any other situation. |

- Agents **MAY** omit `employer` and `job_title` when `status` is
  `unemployed`, `student` or `retired`.
- A `start_date` in the future describes an accepted job offer. Providers
  **MUST** accept it.

## Inquiries and Tour Requests

The extension extends application sessions only, because most US rental
applications ask about employment while only Site A asks on inquiry and tour
leads. Site A's
[`example.site-a.leasing.lead`](../../provider-extensions.md#site-a-lead-details)
example carries employment on those leads and reuses this extension's
Employment type.

Income from the job travels in the
[Financials](financials.md) extension, not here.

## Operations

The extension adds no operations. `employment` travels on Create and Update
Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session that omits `employment`
  clears it.

**Response behavior:**

- Providers echo the stored `employment` object.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **MUST NOT** send supervisor contact details, pay stubs or other documents.
  The extension carries none of them.

### Provider

- **MUST NOT** contact the employer named in `employment`, such as to
  verify employment, unless the Renter authorizes it on the Provider's own
  site, for example through a handoff.

## Examples

### Session With a New Job

The Renter has accepted a job offer that starts in January.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=employment -->
```json
{
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "employment": {
    "status": "employed",
    "employer": "Harbor Health",
    "job_title": "Nurse Practitioner",
    "start_date": "2027-01-04"
  }
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=employment -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.employment": [{ "version": "2026-12-01" }]
    }
  },
  "id": "ors_7Kq2",
  "status": "ready_for_complete",
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "renter": {
    "first_name": "Maya",
    "last_name": "Chen",
    "email": "maya.chen@example.com",
    "phone_number": "+14155550142"
  },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "employment": {
    "status": "employed",
    "employer": "Harbor Health",
    "job_title": "Nurse Practitioner",
    "start_date": "2027-01-04"
  },
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### Unknown Member

The Agent adds `salary` inside `employment`. The object is closed, so the
Provider rejects the request and stores nothing.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=employment expect=invalid -->
```json
{
  "listing": { "url": "https://rentals.example.com/listings/4417-main-st-2b" },
  "consent": {
    "granted_at": "2026-11-16T19:58:00Z",
    "statement": "Share my application details with the landlord of 4417 Main St #2B and let them email me about it.",
    "contact": { "email": true, "sms": false, "calls": false }
  },
  "employment": { "status": "employed", "salary": 96000 }
}
```

**Response**

<!-- ucp:example schema=error -->
```json
{
  "code": "invalid_request",
  "content": "Unknown field $.employment.salary."
}
```
