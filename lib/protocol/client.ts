import { contentDigest } from "./digest.ts";
import { requiredComponents, signRequest, type SigningKey } from "./signatures.ts";

export type SignedRequestInput = {
  method: string;
  url: string;
  body?: unknown;
  rawBody?: string;
  profileUrl: string;
  key: SigningKey;
  idempotencyKey?: string | null;
  requestId?: string | null;
  extraHeaders?: Record<string, string>;
  overrideHeaders?: Record<string, string>;
  components?: string[];
};

export function buildSignedRequest(input: SignedRequestInput): { url: string; init: RequestInit } {
  const url = new URL(input.url);
  const text = input.rawBody ?? (input.body === undefined ? undefined : JSON.stringify(input.body));
  const bytes = text === undefined ? undefined : new TextEncoder().encode(text);
  const headers = new Headers({ "ucp-agent": `profile="${input.profileUrl}"`, accept: "application/json" });
  const mutating = input.method === "POST" || input.method === "PUT";
  if (mutating && input.idempotencyKey !== null) headers.set("idempotency-key", input.idempotencyKey ?? crypto.randomUUID());
  if (input.requestId !== null) headers.set("request-id", input.requestId ?? crypto.randomUUID());
  if (bytes) {
    headers.set("content-type", "application/json");
    headers.set("content-digest", contentDigest(bytes));
  }
  for (const [k, v] of Object.entries(input.extraHeaders ?? {})) headers.set(k, v);
  const req = { method: input.method, url, headers, body: bytes };
  const sig = signRequest(req, input.key, input.components ?? requiredComponents(req, "request"));
  headers.set("signature-input", sig["signature-input"]);
  headers.set("signature", sig.signature);
  for (const [k, v] of Object.entries(input.overrideHeaders ?? {})) headers.set(k, v);
  return { url: url.toString(), init: { method: input.method, headers, body: bytes } };
}

export async function signedFetch(input: SignedRequestInput): Promise<Response> {
  const { url, init } = buildSignedRequest(input);
  return fetch(url, init);
}
