import { NS, RESOURCES, extensionSchema, type Resource } from "./schemas.ts";

export type CapabilityEntry = { version: string; spec?: string; schema?: string; extends?: string | string[]; config?: Record<string, unknown>; [k: string]: unknown };
export type Profile = { ucp: { version: string; services?: Record<string, unknown[]>; capabilities: Record<string, CapabilityEntry[]>; payment_handlers?: Record<string, unknown>; [k: string]: unknown }; keys?: unknown[]; [k: string]: unknown };
export type ActiveEntry = { version: string; parents?: string[] };
export type ActiveSet = Record<string, ActiveEntry>;

export function schemaParents(name: string): string[] {
  const defs = extensionSchema(name)?.$defs ?? {};
  return Object.keys(defs).filter((k) => k.startsWith(NS) && !k.slice(NS.length).includes("."));
}

function listOf(ext: string | string[] | undefined): string[] {
  if (ext === undefined) return [];
  return Array.isArray(ext) ? ext : [ext];
}

function parentsOf(name: string, pe: CapabilityEntry, ae: CapabilityEntry): string[] {
  const known = schemaParents(name);
  if (known.length) return known;
  return [...new Set([...listOf(pe.extends), ...listOf(ae.extends)])];
}

export function negotiate(provider: Profile, agent: Profile): ActiveSet {
  const out: ActiveSet = {};
  const p = provider.ucp.capabilities ?? {};
  const a = agent.ucp.capabilities ?? {};
  for (const name of Object.keys(p)) {
    if (!a[name]) continue;
    const common = p[name].map((e) => e.version).filter((v) => a[name].some((e) => e.version === v)).sort();
    if (!common.length) continue;
    const version = common[common.length - 1];
    const pe = p[name].find((e) => e.version === version)!;
    const ae = a[name].find((e) => e.version === version)!;
    const isRoot = name.startsWith(NS) && RESOURCES.includes(name.slice(NS.length) as Resource);
    const isExtension = !isRoot && (pe.extends !== undefined || ae.extends !== undefined || extensionSchema(name) !== undefined);
    out[name] = isExtension ? { version, parents: parentsOf(name, pe, ae) } : { version };
  }
  for (;;) {
    let changed = false;
    for (const [name, entry] of Object.entries(out)) {
      if (!entry.parents) continue;
      const kept = entry.parents.filter((x) => out[x] !== undefined);
      if (kept.length !== entry.parents.length) { entry.parents = kept; changed = true; }
      if (!kept.length) { delete out[name]; changed = true; }
    }
    if (!changed) break;
  }
  return out;
}

export function activeFor(set: ActiveSet, resource: string): string[] {
  const root = NS + resource;
  if (!set[root]) return [];
  return [root, ...Object.keys(set).filter((n) => set[n].parents?.includes(root))];
}
