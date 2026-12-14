import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, type KeyObject } from "node:crypto";
import { contentDigest } from "./digest.ts";
import { signRequest, verifyRequest, requiredComponents, type Jwk, type SignableRequest } from "./signatures.ts";

const enc = new TextEncoder();

function keyPair(kind: "ec" | "ed25519", kid: string): { priv: KeyObject; jwk: Jwk; alg: "ES256" | "EdDSA" } {
  const { privateKey, publicKey } = kind === "ec" ? generateKeyPairSync("ec", { namedCurve: "P-256" }) : generateKeyPairSync("ed25519");
  const jwk = { ...(publicKey.export({ format: "jwk" }) as Jwk), kid };
  return { priv: privateKey, jwk, alg: kind === "ec" ? "ES256" : "EdDSA" };
}

function request(body = '{"a":1}'): SignableRequest {
  const bytes = enc.encode(body);
  const headers = new Headers({
    "content-type": "application/json",
    "ucp-agent": 'profile="https://agent.example/.well-known/ucp"',
    "idempotency-key": "6f1d2c8e-4b7a-4f0e-9a51-2c3d4e5f6a7b",
    "content-digest": contentDigest(bytes),
  });
  return { method: "POST", url: new URL("https://api.example.com/openrental/inquiries"), headers, body: bytes };
}

function signed(req: SignableRequest, k: ReturnType<typeof keyPair>, components = requiredComponents(req, "request")): SignableRequest {
  const sig = signRequest(req, { kid: k.jwk.kid!, privateKey: k.priv, alg: k.alg }, components);
  req.headers.set("signature-input", sig["signature-input"]);
  req.headers.set("signature", sig.signature);
  return req;
}

test("round-trips ES256 and Ed25519", () => {
  for (const kind of ["ec", "ed25519"] as const) {
    const k = keyPair(kind, `k-${kind}`);
    const req = signed(request(), k);
    assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: true, keyid: `k-${kind}` });
  }
});

test("rejects missing headers", () => {
  const k = keyPair("ec", "k1");
  const req = request();
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "signature_missing" });
});

test("rejects tampered path", () => {
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  req.url = new URL("https://api.example.com/openrental/tour-requests");
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "signature_invalid" });
});

test("rejects unknown keyid", () => {
  const k = keyPair("ec", "k1");
  const other = keyPair("ec", "k2");
  const req = signed(request(), k);
  assert.deepEqual(verifyRequest(req, [other.jwk], requiredComponents(req, "request")), { ok: false, code: "key_not_found" });
});

test("rejects alg parameter", () => {
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  req.headers.set("signature-input", req.headers.get("signature-input")! + ';alg="ecdsa-p256-sha256"');
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "signature_invalid" });
});

test("rejects uncovered required component", () => {
  const k = keyPair("ec", "k1");
  const req = request();
  const without = requiredComponents(req, "request").filter((c) => c !== "ucp-agent");
  signed(req, k, without);
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "signature_invalid" });
});

test("requires a fresh created parameter", () => {
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  const created = Number(req.headers.get("signature-input")!.match(/;created=(\d+)/)![1]);
  assert.ok(Math.abs(created - Date.now() / 1000) < 5);
  assert.equal(verifyRequest(req, [k.jwk], requiredComponents(req, "request"), created + 300).ok, true);
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request"), created + 301), { ok: false, code: "signature_invalid" });
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request"), created - 301), { ok: false, code: "signature_invalid" });
  req.headers.set("signature-input", req.headers.get("signature-input")!.replace(/;created=\d+/, ""));
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "signature_invalid" });
});

test("rejects body change", () => {
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  req.body = enc.encode('{"a":2}');
  assert.deepEqual(verifyRequest(req, [k.jwk], requiredComponents(req, "request")), { ok: false, code: "digest_mismatch" });
});

test("rejects RSA key", () => {
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  const rsa = { ...(publicKey.export({ format: "jwk" }) as Jwk), kid: "k1" };
  assert.deepEqual(verifyRequest(req, [rsa], requiredComponents(req, "request")), { ok: false, code: "algorithm_unsupported" });
});

test("ES256 uses raw r||s", () => {
  const k = keyPair("ec", "k1");
  const req = signed(request(), k);
  const value = req.headers.get("signature")!.match(/:([^:]+):/)![1];
  assert.equal(Buffer.from(value, "base64").length, 64);
});

test("requires webhook components", () => {
  const req = request();
  req.headers.set("webhook-id", "w1");
  req.headers.set("webhook-timestamp", "1794867240");
  const comps = requiredComponents(req, "webhook");
  assert.ok(comps.includes("webhook-id") && comps.includes("webhook-timestamp"));
  assert.ok(!comps.includes("idempotency-key"));
});

test("matches spec example digest", () => {
  const body = '{\n  "content": "Great. Is there parking for one car?"\n}';
  assert.equal(contentDigest(enc.encode(body)), "sha-256=:AiRf+YtbSSbYBQnQxDQGnOKZgC8u/Y39nzihdaygLb0=:");
});
