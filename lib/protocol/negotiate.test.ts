import { test } from "node:test";
import assert from "node:assert/strict";
import { negotiate, activeFor, type Profile } from "./negotiate.ts";

const NS = "dev.openrental.leasing.";
const V = "2026-12-01";
const cap = (version = V, extra: Record<string, unknown> = {}) => [{ version, ...extra }];

function profile(caps: Record<string, unknown[]>): Profile {
  return { ucp: { version: "2026-08-25", capabilities: caps as Profile["ucp"]["capabilities"] } };
}

test("intersects names and versions", () => {
  const provider = profile({ [NS + "inquiry"]: cap(), [NS + "tour_request"]: cap() });
  const agent = profile({ [NS + "inquiry"]: cap(), [NS + "application_session"]: cap() });
  const set = negotiate(provider, agent);
  assert.deepEqual(Object.keys(set).sort(), [NS + "inquiry"]);
  const old = profile({ [NS + "inquiry"]: cap("2026-01-01") });
  assert.deepEqual(Object.keys(negotiate(provider, old)), []);
});

test("picks the highest common version", () => {
  const provider = profile({ [NS + "inquiry"]: [{ version: "2026-06-01" }, { version: V }] });
  const agent = profile({ [NS + "inquiry"]: [{ version: V }, { version: "2026-06-01" }] });
  assert.equal(negotiate(provider, agent)[NS + "inquiry"].version, V);
});

test("prunes orphan extensions", () => {
  const provider = profile({ [NS + "inquiry"]: cap(), [NS + "employment"]: cap(V, { extends: NS + "application_session" }) });
  const agent = profile({ [NS + "inquiry"]: cap(), [NS + "employment"]: cap(V, { extends: NS + "application_session" }) });
  assert.deepEqual(Object.keys(negotiate(provider, agent)), [NS + "inquiry"]);
});

test("an extension is active on every active parent it extends", () => {
  const provider = profile({ [NS + "application_session"]: cap(), [NS + "inquiry"]: cap(), [NS + "move"]: cap(V, { extends: [NS + "application_session"] }) });
  const agent = profile({ [NS + "application_session"]: cap(), [NS + "inquiry"]: cap(), [NS + "move"]: cap(V, { extends: NS + "inquiry" }) });
  const set = negotiate(provider, agent);
  assert.ok(activeFor(set, "application_session").includes(NS + "move"));
  assert.ok(activeFor(set, "inquiry").includes(NS + "move"));
  assert.ok(!activeFor(set, "tour_request").includes(NS + "move"));
});

test("an unknown extension takes its parents from extends", () => {
  const ext = "com.rent-hub.leasing.parking";
  const provider = profile({ [NS + "inquiry"]: cap(), [NS + "tour_request"]: cap(), [ext]: cap(V, { extends: NS + "tour_request" }) });
  const agent = profile({ [NS + "inquiry"]: cap(), [NS + "tour_request"]: cap(), [ext]: cap(V, { extends: NS + "tour_request" }) });
  const set = negotiate(provider, agent);
  assert.ok(activeFor(set, "tour_request").includes(ext));
  assert.ok(!activeFor(set, "inquiry").includes(ext));
});

test("activeFor lists the root capability first", () => {
  const p = profile({ [NS + "inquiry"]: cap() });
  assert.deepEqual(activeFor(negotiate(p, p), "inquiry"), [NS + "inquiry"]);
});
