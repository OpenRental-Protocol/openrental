import { test } from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, NS, VERSION } from "../lib/protocol/schemas.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

const ROOTS = ["application_session", "inquiry", "tour_request", "application"];

function rootOf(json) {
  if (json.application_session_id) return "application";
  const caps = Object.keys((json.ucp && json.ucp.capabilities) || {});
  return ROOTS.find((r) => caps.includes(NS + r)) || null;
}

function requestSpec(method, path) {
  if (/\/conversation$/.test(path)) return { schema: "conversation_entry_request" };
  if (method === "POST" && /\/application-sessions$/.test(path)) return { schema: "application_session", direction: "request", op: "create" };
  if (method === "PUT" && /\/application-sessions\/[^/]+$/.test(path)) return { schema: "application_session", direction: "request", op: "update" };
  if (method === "POST" && /\/inquiries$/.test(path)) return { schema: "inquiry", direction: "request", op: "create" };
  if (method === "POST" && /\/tour-requests$/.test(path)) return { schema: "tour_request", direction: "request", op: "create" };
  return null;
}

const fmt = (r) => [...r.shape, ...r.missing, ...r.invalid].join("; ");

test("every demo payload matches the schemas", async () => {
  const { examples } = await import("./demo-run.mjs");
  const failures = [];
  let checked = 0;
  for (const ex of examples) {
    const [method, url] = ex.req.split(" ");
    const path = (url || "").replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
    const status = parseInt(ex.res, 10);
    const res = ex.resJson;
    const codes = new Set(((res && res.messages) || []).map((m) => m.code));
    const isWebhook = /webhooks?/.test(path) && ex.reqJson && ex.reqJson.ucp;

    if (ex.reqJson && method !== "GET") {
      let spec = requestSpec(method, path);
      if (isWebhook) {
        const r = rootOf(ex.reqJson);
        spec = r ? { schema: r, direction: "response", active: Object.keys(ex.reqJson.ucp.capabilities || {}) } : null;
        if (!spec) failures.push(`${ex.where}: webhook body names no resource capability`);
      }
      if (spec) {
        const r = check(spec, ex.reqJson);
        checked++;
        const rejected = status === 400 && res && res.code === "invalid_request";
        if (r.shape.length && !rejected) failures.push(`${ex.where}: request shape ${r.shape.join("; ")}`);
        if (r.missing.length && !rejected && !codes.has("missing")) failures.push(`${ex.where}: request missing ${r.missing.join("; ")}`);
        if (r.invalid.length && !rejected && !codes.has("invalid")) failures.push(`${ex.where}: request invalid ${r.invalid.join("; ")}`);
      }
    }

    if (!res || typeof res !== "object") continue;
    let spec = null;
    if (path.endsWith("/.well-known/ucp")) spec = { schema: "ucp:profile", def: "business_schema" };
    else if (/profile/.test(path) && res.ucp && res.ucp.services) spec = { schema: "ucp:profile", def: "platform_schema" };
    else if (res.code && res.content && !res.ucp) {
      spec = { schema: "error" };
      if (status < 400) failures.push(`${ex.where}: transport error with status ${status}`);
    } else if (res.ucp && res.ucp.status === "error" && !res.id) spec = { schema: "ucp:common/types/error_response" };
    else if (res.ucp && res.id) {
      const r = rootOf(res);
      if (!r) { failures.push(`${ex.where}: response names no resource capability`); continue; }
      spec = { schema: r, direction: "response", active: Object.keys(res.ucp.capabilities || {}) };
    } else if (isWebhook && res.ucp) spec = { schema: "ucp:ucp", def: "base", sub: "ucp" };
    if (!spec) continue;
    const r = check(spec, spec.sub ? res[spec.sub] : res);
    checked++;
    if (r.shape.length) failures.push(`${ex.where}: response shape ${r.shape.join("; ")}`);
    if (r.missing.length && !codes.has("missing") && !codes.has("invalid") && !["incomplete", "canceled"].includes(res.status)) failures.push(`${ex.where}: response missing ${r.missing.join("; ")}`);
    if (r.invalid.length && !codes.has("invalid")) failures.push(`${ex.where}: response invalid ${r.invalid.join("; ")}`);
  }
  if (checked < 300) failures.push(`only ${checked} payloads checked`);
  if (failures.length) throw new Error(`${failures.length} payloads break the schemas:\n` + [...new Set(failures)].slice(0, 80).join("\n"));
});

test("examples/ match the schemas", () => {
  const dir = join(root, "examples", VERSION);
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const ex = JSON.parse(readFileSync(join(dir, f), "utf8"));
    const r = check(ex.spec, ex.body);
    if (fmt(r)) throw new Error(`${f}: ${fmt(r)}`);
  }
});

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : f.endsWith(".md") ? [p] : [];
  });
}

test("annotated JSON examples in the spec match the schemas", () => {
  const failures = [];
  let n = 0;
  const re = /<!--\s*ucp:example\s+([^>]*?)\s*-->\s*```(json|http)\n([\s\S]*?)```/g;
  for (const file of walk(join(root, "spec", VERSION))) {
    const md = readFileSync(file, "utf8");
    for (const m of md.matchAll(re)) {
      const attrs = Object.fromEntries(m[1].split(/\s+/).map((kv) => kv.split("=")));
      const where = `${file.slice(root.length)} (${m[1]})`;
      let text = m[3];
      if (m[2] === "http") {
        const i = text.search(/\n\s*\n/);
        if (i < 0) continue;
        text = text.slice(i).trim();
        if (!text) continue;
      }
      let body;
      try { body = JSON.parse(text); } catch (e) { failures.push(`${where}: not valid JSON (${e.message})`); continue; }
      const spec = { schema: attrs.schema, def: attrs.def, op: attrs.op, direction: attrs.direction };
      if (attrs.extensions) spec.active = attrs.extensions.split(",").map((e) => (e.includes(".") ? e : NS + e));
      const target = attrs.target ? attrs.target.replace(/^\$\./, "").split(".").reduce((o, k) => o && o[k], body) : body;
      let r;
      try { r = check(spec, target); } catch (e) { failures.push(`${where}: ${e.message}`); continue; }
      n++;
      const errs = fmt(r);
      if (attrs.expect === "invalid") { if (!errs) failures.push(`${where}: expected to be invalid`); }
      else if (errs) failures.push(`${where}: ${errs}`);
    }
  }
  if (failures.length) throw new Error(`${failures.length} spec examples fail (${n} checked):\n` + failures.join("\n"));
});
