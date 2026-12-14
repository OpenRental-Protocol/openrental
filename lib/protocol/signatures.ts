import { createPublicKey, sign, verify, type KeyObject } from "node:crypto";
import { digestMatches } from "./digest.ts";

export type Jwk = { kty: string; crv?: string; x?: string; y?: string; kid?: string; use?: string; alg?: string; [k: string]: unknown };
export type SignableRequest = { method: string; url: URL; headers: Headers; body?: Uint8Array; status?: number };
export type SigningKey = { kid: string; privateKey: KeyObject; alg: "ES256" | "EdDSA" };
export type VerifyFailure = "signature_missing" | "signature_invalid" | "key_not_found" | "algorithm_unsupported" | "digest_mismatch";
export type VerifyResult = { ok: true; keyid: string } | { ok: false; code: VerifyFailure };

const LABEL = "sig1";
export const MAX_SKEW_SECONDS = 300;

export function requiredComponents(req: SignableRequest, kind: "request" | "webhook" | "response"): string[] {
  const c = [kind === "response" ? "@status" : "@method", "@authority", "@path"];
  if (req.url.search) c.push("@query");
  c.push("ucp-agent");
  if (kind === "request" && req.headers.has("idempotency-key")) c.push("idempotency-key");
  if (req.body && req.body.length) c.push("content-digest", "content-type");
  if (kind === "webhook") c.push("webhook-id", "webhook-timestamp");
  return c;
}

function componentValue(req: SignableRequest, name: string): string | undefined {
  switch (name) {
    case "@method": return req.method.toUpperCase();
    case "@authority": return req.url.host.toLowerCase();
    case "@path": return req.url.pathname;
    case "@query": return req.url.search || "?";
    case "@status": return req.status === undefined ? undefined : String(req.status);
    default: {
      const v = req.headers.get(name);
      return v === null ? undefined : v.trim();
    }
  }
}

function signatureBase(req: SignableRequest, components: string[], params: string): string | undefined {
  const lines: string[] = [];
  for (const c of components) {
    const v = componentValue(req, c);
    if (v === undefined) return undefined;
    lines.push(`"${c}": ${v}`);
  }
  lines.push(`"@signature-params": ${params}`);
  return lines.join("\n");
}

function paramsString(components: string[], kid: string, created: number): string {
  return `(${components.map((c) => `"${c}"`).join(" ")});created=${created};keyid="${kid}"`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

export function signRequest(req: SignableRequest, key: SigningKey, components: string[], created = nowSeconds()): { "signature-input": string; signature: string } {
  const params = paramsString(components, key.kid, created);
  const base = signatureBase(req, components, params);
  if (base === undefined) throw new Error("cannot sign: a covered component is missing");
  const data = Buffer.from(base, "utf8");
  const sig = key.alg === "ES256" ? sign("sha256", data, { key: key.privateKey, dsaEncoding: "ieee-p1363" }) : sign(null, data, key.privateKey);
  return { "signature-input": `${LABEL}=${params}`, signature: `${LABEL}=:${sig.toString("base64")}:` };
}

type ParsedInput = { label: string; components: string[]; params: Record<string, string>; raw: string };

export function parseSignatureInput(value: string): ParsedInput | undefined {
  const m = value.trim().match(/^([a-z][a-z0-9_.*-]*)=(\(([^)]*)\)((?:;[a-z][a-z0-9_.*-]*=(?:"[^"]*"|-?\d+))*))$/);
  if (!m) return undefined;
  const components = [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  const params: Record<string, string> = {};
  for (const p of m[4].matchAll(/;([a-z][a-z0-9_.*-]*)=("([^"]*)"|-?\d+)/g)) params[p[1]] = p[3] ?? p[2];
  return { label: m[1], components, params, raw: m[2] };
}

function publicKeyFor(jwk: Jwk): { key: KeyObject; alg: "ES256" | "EdDSA" } | "unsupported" | "invalid" {
  const alg = jwk.kty === "EC" && jwk.crv === "P-256" ? "ES256" : jwk.kty === "OKP" && jwk.crv === "Ed25519" ? "EdDSA" : undefined;
  if (!alg) return "unsupported";
  try { return { key: createPublicKey({ key: jwk as never, format: "jwk" }), alg }; } catch { return "invalid"; }
}

export function verifyRequest(req: SignableRequest, keys: Jwk[], required: string[], now = nowSeconds()): VerifyResult {
  const input = req.headers.get("signature-input");
  const signature = req.headers.get("signature");
  if (!input || !signature) return { ok: false, code: "signature_missing" };
  const parsed = parseSignatureInput(input);
  if (!parsed || "alg" in parsed.params || !parsed.params.keyid) return { ok: false, code: "signature_invalid" };
  if (!required.every((c) => parsed.components.includes(c))) return { ok: false, code: "signature_invalid" };
  const created = Number(parsed.params.created);
  if (!/^\d+$/.test(parsed.params.created ?? "") || Math.abs(now - created) > MAX_SKEW_SECONDS) return { ok: false, code: "signature_invalid" };
  const sm = signature.trim().match(new RegExp(`^${parsed.label}=:([A-Za-z0-9+/=]+):$`));
  if (!sm) return { ok: false, code: "signature_invalid" };
  const jwk = keys.find((k) => k.kid === parsed.params.keyid);
  if (!jwk) return { ok: false, code: "key_not_found" };
  const pub = publicKeyFor(jwk);
  if (pub === "unsupported") return { ok: false, code: "algorithm_unsupported" };
  if (pub === "invalid") return { ok: false, code: "signature_invalid" };
  const base = signatureBase(req, parsed.components, parsed.raw);
  if (base === undefined) return { ok: false, code: "signature_invalid" };
  const data = Buffer.from(base, "utf8");
  const sig = Buffer.from(sm[1], "base64");
  const valid = pub.alg === "ES256" ? verify("sha256", data, { key: pub.key, dsaEncoding: "ieee-p1363" }, sig) : verify(null, data, pub.key, sig);
  if (!valid) return { ok: false, code: "signature_invalid" };
  if (req.body && req.body.length && !digestMatches(req.headers.get("content-digest"), req.body)) return { ok: false, code: "digest_mismatch" };
  return { ok: true, keyid: parsed.params.keyid };
}
