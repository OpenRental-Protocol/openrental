# Vehicles Extension

## Overview

The Vehicles extension lets an Agent list the vehicles the household will park
at the property, as US rental applications ask, so the Landlord can plan
parking and register vehicles.

**Key features:**

- Up to four vehicles per application
- Vehicle type from an open vocabulary
- Optional make, model and year

**Dependencies:**

- [Application Session Capability](../application-session/index.md)

## Discovery

Providers advertise Vehicles support in their profile:

```json
{
  "dev.openrental.leasing.vehicles": [
    {
      "version": "2026-12-01",
      "extends": "dev.openrental.leasing.application_session",
      "spec": "https://openrental.dev/spec/2026-12-01/leasing/extensions/vehicles/",
      "schema": "https://openrental.dev/schemas/2026-12-01/vehicles.json"
    }
  ]
}
```

## Schema

When this extension is active, application sessions gain a top-level
`vehicles` array.

### Application Session Fields

| Name | Type | Requirement | Description |
|---|---|---|---|
| `vehicles` | Array[[Vehicle](#vehicle)] | Optional | Vehicles the household will park at the property. Maximum 4 entries. |

### Vehicle

`vehicles[]` entries are open objects: a Provider ignores members it does not
recognize.

| Name | Type | Requirement | Description |
|---|---|---|---|
| `type` | string | **Required** | Kind of vehicle. Open vocabulary; see [Vehicle Types](#vehicle-types). |
| `make` | string | Optional | Manufacturer, such as `Toyota`. Maximum 50 characters. |
| `model` | string | Optional | Model, such as `Prius`. Maximum 50 characters. |
| `year` | integer | Optional | Model year. Minimum `1900`, maximum `2100`. |

## Vehicle Types

`type` is an open vocabulary. Consumers **MUST** tolerate values they do not
recognize and show them as given.

| Value | Meaning |
|---|---|
| `car` | A passenger car, SUV or van. |
| `motorcycle` | A motorcycle or scooter. |
| `truck` | A pickup or other light truck. |
| `other` | Any other vehicle, such as a trailer or a boat. |

An empty `vehicles` array states that the household will park no vehicle. An
absent `vehicles` field states nothing.

## Identifying Data

A vehicle entry describes the vehicle by type, make, model and year only.

- Agents **MUST NOT** send a license plate number, a vehicle identification
  number (VIN), registration or insurance details in any field. A Provider
  that registers vehicles for parking collects them on its own site, after a
  handoff.

## Operations

The extension adds no operations. `vehicles` travels on Create and Update
Application Session.

**Request behavior:**

- **Full replacement**: an Update Application Session replaces `vehicles` as a
  whole array. Omitting it clears it.

**Response behavior:**

- Providers echo the stored `vehicles` array.
- A wrong value, such as a `year` outside its range, is an `invalid` message
  on that member, such as `$.vehicles[0].year`.

## Guidelines

(In addition to the overarching guidelines)

### Agent

- **SHOULD** send `vehicles: []` when the Renter says the household has no
  vehicle, so the Provider does not ask again.

### Provider

- **SHOULD** tell the Landlord when the household lists more vehicles than the
  unit has parking spaces, and leave the decision to the Landlord.

## Examples

### Session With One Car

The Renter will park one car at the property.

**Request**

<!-- ucp:example schema=application_session op=create direction=request extensions=vehicles -->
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
  "vehicles": [{ "type": "car", "make": "Toyota", "model": "Prius", "year": 2019 }]
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=vehicles -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.vehicles": [{ "version": "2026-12-01" }]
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
  "vehicles": [{ "type": "car", "make": "Toyota", "model": "Prius", "year": 2019 }],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:00:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:00:00Z"
}
```

### No Vehicle

The Renter says the household has no vehicle. The Agent sends an empty array.

**Request**

<!-- ucp:example schema=application_session op=update direction=request extensions=vehicles -->
```json
{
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
  "vehicles": []
}
```

**Response**

<!-- ucp:example schema=application_session direction=response extensions=vehicles -->
```json
{
  "ucp": {
    "version": "2026-08-25",
    "status": "success",
    "capabilities": {
      "dev.openrental.leasing.application_session": [{ "version": "2026-12-01" }],
      "dev.openrental.leasing.vehicles": [{ "version": "2026-12-01" }]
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
  "vehicles": [],
  "links": [
    { "type": "terms_of_service", "url": "https://rentals.example.com/terms" },
    { "type": "privacy_policy", "url": "https://rentals.example.com/privacy" }
  ],
  "expires_at": "2026-11-17T02:05:00Z",
  "created_at": "2026-11-16T20:00:00Z",
  "updated_at": "2026-11-16T20:05:00Z"
}
```
