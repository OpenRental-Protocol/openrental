import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import type { ErrorObject, ValidateFunction } from "ajv";
import addFormatsModule from "ajv-formats";

export type JsonSchema = Record<string, any>;
export type Resource = "application_session" | "application" | "inquiry" | "tour_request";
export type CheckSpec = { schema: string; def?: string; op?: string; direction?: "request" | "response"; active?: string[] };
export type CheckResult = { shape: string[]; missing: string[]; invalid: string[]; errors: SchemaIssue[] };
export type SchemaIssue = { kind: "shape" | "missing" | "invalid"; path: string; message: string };

export const VERSION = "2026-12-01";
export const UCP_VERSION = "2026-08-25";
export const BASE = `https://openrental.dev/schemas/${VERSION}/`;
export const UCP = `https://ucp.dev/${UCP_VERSION}/schemas/`;
export const NS = "dev.openrental.leasing.";
export const RESOURCES: Resource[] = ["application_session", "application", "inquiry", "tour_request"];

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : f.endsWith(".json") ? [p] : [];
  });
}

const addFormats = (addFormatsModule as unknown as { default?: typeof addFormatsModule }).default ?? addFormatsModule;
export const ajv = new Ajv2020({ allErrors: true, strict: false });
(addFormats as unknown as (a: Ajv2020) => void)(ajv);
for (const k of ["ucp_request", "ucp_response", "name", "version", "requires"]) ajv.addKeyword(k);

export const ours: Record<string, JsonSchema> = {};
for (const p of walk(join(ROOT, "vendor/ucp", UCP_VERSION, "schemas"))) ajv.addSchema(JSON.parse(readFileSync(p, "utf8")));
for (const p of walk(join(ROOT, "schemas", VERSION))) {
  const s = JSON.parse(readFileSync(p, "utf8"));
  ours[s.$id.slice(BASE.length).replace(".json", "")] = s;
  ajv.addSchema(s);
}
export const EXTENSIONS = Object.keys(ours).filter((n) => ours[n].name && !RESOURCES.includes(n as Resource));
export const PROVIDER_EXTENSIONS: Record<string, JsonSchema> = {};
for (const p of walk(join(ROOT, "examples", "provider-extensions"))) {
  const s = JSON.parse(readFileSync(p, "utf8"));
  PROVIDER_EXTENSIONS[s.name] = s;
  ajv.addSchema(s);
}

export function extensionSchema(name: string): JsonSchema | undefined {
  if (name.startsWith(NS)) return ours[name.slice(NS.length)];
  return PROVIDER_EXTENSIONS[name];
}

function mode(annotation: unknown, op?: string): string | undefined {
  if (annotation === undefined) return undefined;
  if (typeof annotation === "string") return annotation;
  return (annotation as Record<string, string>)[op ?? ""] ?? "omit";
}

export function extensionFields(name: string, resource: Resource): string[] {
  const def = extensionSchema(name)?.$defs?.[NS + resource];
  return def ? Object.keys(def.allOf[1].properties) : [];
}

export function resolve(resource: Resource, { direction, op, active }: { direction?: "request" | "response"; op?: string; active?: string[] } = {}): JsonSchema {
  const parent = NS + resource;
  const props: Record<string, any> = { ...ours[resource].properties };
  const all: [string, JsonSchema][] = [...EXTENSIONS.map((e): [string, JsonSchema] => [NS + e, ours[e]]), ...Object.entries(PROVIDER_EXTENSIONS)];
  for (const [name, schema] of all) {
    if (active && !active.includes(name)) continue;
    const def = schema.$defs?.[parent];
    if (def) Object.assign(props, JSON.parse(JSON.stringify(def.allOf[1].properties).replace(/"\$ref":"#\//g, `"$ref":"${schema.$id}#/`)));
  }
  const required = new Set<string>(direction === "request" ? [] : ours[resource].required);
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(props)) {
    const m = mode(direction === "request" ? v.ucp_request : v.ucp_response, op);
    if (m === "omit") { required.delete(k); continue; }
    if (m === "required") required.add(k);
    if (m === "optional") required.delete(k);
    out[k] = v;
  }
  for (const k of [...required]) if (!(k in out)) required.delete(k);
  const rules = direction === "request" ? undefined : ours[resource].allOf;
  return { type: "object", properties: out, required: [...required], ...(rules ? { allOf: rules } : {}) };
}

const cache = new Map<string, ValidateFunction>();
export function validator(spec: CheckSpec): ValidateFunction {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) return hit;
  let v: ValidateFunction | undefined;
  if (RESOURCES.includes(spec.schema as Resource)) v = ajv.compile(resolve(spec.schema as Resource, spec));
  else if (spec.schema.startsWith("ucp:")) v = ajv.getSchema(UCP + spec.schema.slice(4) + ".json" + (spec.def ? "#/$defs/" + spec.def : ""));
  else v = ajv.getSchema(BASE + spec.schema + ".json" + (spec.def ? "#/$defs/" + spec.def : ""));
  if (!v) throw new Error("unknown schema " + key);
  cache.set(key, v);
  return v;
}

const IGNORE = new Set(["allOf", "anyOf", "oneOf", "not", "if", "then", "else"]);
const SHAPE = new Set(["type", "additionalProperties", "const"]);

export function toJsonPath(instancePath: string, extra?: string): string {
  const parts = instancePath.split("/").slice(1).map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
  if (extra) parts.push(extra);
  return "$" + parts.map((p) => (/^\d+$/.test(p) ? `[${p}]` : `.${p}`)).join("");
}

function issueOf(e: ErrorObject): SchemaIssue {
  const kind = SHAPE.has(e.keyword) ? "shape" : e.keyword === "required" ? "missing" : "invalid";
  const extra = e.keyword === "required" || e.keyword === "dependentRequired" ? (e.params as { missingProperty: string }).missingProperty : e.keyword === "additionalProperties" ? (e.params as { additionalProperty: string }).additionalProperty : undefined;
  return { kind, path: toJsonPath(e.instancePath, extra), message: e.message ?? e.keyword };
}

export function check(spec: CheckSpec, json: unknown): CheckResult {
  const v = validator(spec);
  if (v(json)) return { shape: [], missing: [], invalid: [], errors: [] };
  const all = v.errors ?? [];
  const choice = all.filter((e) => (e.keyword === "oneOf" || e.keyword === "anyOf") && !/\/ucp(\/|$)|\/messages\//.test(e.instancePath));
  const dependent = new Set(all.filter((e) => e.keyword === "dependentRequired").map((e) => e.instancePath));
  const oneOf = choice.filter((c) => !choice.some((o) => o !== c && c.schemaPath.startsWith(o.schemaPath + "/") && c.instancePath.startsWith(o.instancePath)));
  const insideOneOf = (e: ErrorObject) => oneOf.some((o) => e.schemaPath.startsWith(o.schemaPath + "/") && e.instancePath.startsWith(o.instancePath));
  const errs = all.filter((e) => !IGNORE.has(e.keyword) && !insideOneOf(e));
  const fmt = (e: ErrorObject) => `${e.instancePath || "/"} ${e.keyword} ${e.message}`;
  const dedupe = (a: string[]) => [...new Set(a)];
  const reported = oneOf.filter((e) => !dependent.has(e.instancePath));
  const issues = [...errs.map(issueOf), ...reported.map((e): SchemaIssue => ({ kind: "invalid", path: toJsonPath(e.instancePath), message: e.message ?? "oneOf" }))];
  return {
    shape: dedupe(errs.filter((e) => SHAPE.has(e.keyword)).map(fmt)),
    missing: dedupe(errs.filter((e) => e.keyword === "required").map(fmt)),
    invalid: dedupe([...errs.filter((e) => !SHAPE.has(e.keyword) && e.keyword !== "required").map(fmt), ...reported.map(fmt)]),
    errors: issues,
  };
}
