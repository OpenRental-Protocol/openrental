import { test } from "node:test";
import assert from "node:assert/strict";
import { check, NS } from "./schemas.ts";

const active = [NS + "application_session", NS + "rental_history", NS + "financials"];
const consent = { granted_at: "2026-11-16T19:58:00Z", statement: "Share my details.", contact: { email: true, sms: false, calls: false } };
const issues = (body: Record<string, unknown>) => check({ schema: "application_session", direction: "request", op: "create", active }, { listing: { url: "https://rentals.example.com/l/1" }, consent, ...body }).errors.map((e) => [e.kind, e.path]);

test("dependentRequired names the missing property once", () => {
  assert.deepEqual(issues({ rental_history: { residences: [{ address: { address_locality: "Austin" }, move_in_date: "2023-06-01", monthly_rent: 150000 }] } }), [["invalid", "$.rental_history.residences[0].currency"]]);
  assert.deepEqual(issues({ financials: { credit_score_range: { min: 700 } } }), [["invalid", "$.financials.credit_score_range.max"]]);
  assert.deepEqual(issues({ financials: { credit_score_range: { band: "good", min: 700, max: 799 } } }), [["invalid", "$.financials.credit_score_range"]]);
});
