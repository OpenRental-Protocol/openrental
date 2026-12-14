import { createHash } from "node:crypto";

export function sha256Base64(body: Uint8Array): string {
  return createHash("sha256").update(body).digest("base64");
}

export function contentDigest(body: Uint8Array): string {
  return `sha-256=:${sha256Base64(body)}:`;
}

export function digestMatches(header: string | null, body: Uint8Array): boolean {
  if (!header) return false;
  const m = header.match(/sha-256=:([^:]+):/);
  return !!m && m[1] === sha256Base64(body);
}
