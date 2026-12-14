import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, posix } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { marked } from "marked";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "dist");
const VERSION = "2026-12-01";
const cssVersion = createHash("sha256").update(readFileSync(join(root, "site/site.css"))).digest("hex").slice(0, 10);
const template = readFileSync(join(root, "site/template.html"), "utf8").replaceAll("{{cssv}}", cssVersion);
const nav = JSON.parse(readFileSync(join(root, "site/nav.json"), "utf8"));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

function walk(dir, ext) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p, ext) : f.endsWith(ext) ? [p] : [];
  });
}

const rel = (p) => p.slice(root.length).replace(/\\/g, "/");

function urlOf(page) {
  if (page === "site/home.md") return "";
  const noExt = page.replace(/\.md$/, "");
  return noExt.endsWith("/index") ? noExt.slice(0, -"index".length) : noExt + "/";
}

const pages = [
  "site/home.md",
  ...walk(join(root, "spec", VERSION), ".md").map(rel),
  ...walk(join(root, "changelog"), ".md").map(rel),
];

function relHref(fromUrl, toUrl) {
  const fromDir = "/" + fromUrl;
  const target = "/" + toUrl;
  let r = posix.relative(fromDir, target);
  if (toUrl === "" || toUrl.endsWith("/")) r = r ? r + "/" : "./";
  return r || "./";
}

function rewriteLinks(html, page) {
  const from = urlOf(page);
  return html
    .replace(/href="([^"#:]+\.md)(#[^"]*)?"/g, (_, target, hash) => {
      const resolved = posix.normalize(posix.join(posix.dirname(page), target));
      return `href="${relHref(from, urlOf(resolved))}${hash || ""}"`;
    })
    .replace(/href="\/(?!\/)([^"]*)"/g, (_, target) => `href="${relHref(from, target)}"`);
}

function slugify(text) {
  return text.replace(/<[^>]+>/g, "").toLowerCase().replace(/&[a-z0-9#]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function headingIds(html) {
  const seen = new Map();
  return html.replace(/<h([1-4])>(.*?)<\/h\1>/g, (_, level, text) => {
    let id = slugify(text);
    const n = seen.get(id) || 0;
    seen.set(id, n + 1);
    if (n) id += "-" + n;
    return `<h${level} id="${id}">${text}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${level}>`;
  });
}

function renderNav(current) {
  const from = urlOf(current);
  const link = (item) => {
    const to = item.page ? urlOf(item.page) : item.href;
    const active = item.page === current ? ' aria-current="page"' : "";
    const href = /^https?:\/\//.test(to) ? to : relHref(from, to);
    return `<a href="${href}"${active}>${item.title}</a>`;
  };
  const contains = (item) => item.page === current || (item.items || []).some(contains);
  const list = (items) =>
    "<ul>" +
    items
      .map((item) =>
        item.items
          ? `<li><details${contains(item) ? " open" : ""}><summary>${item.title}</summary>${list(item.items)}</details></li>`
          : `<li>${link(item)}</li>`,
      )
      .join("") +
    "</ul>";
  return nav
    .map((entry) => (entry.group ? `<div class="group"><p>${entry.group}</p>${list(entry.items)}</div>` : `<div class="group">${list([entry])}</div>`))
    .join("");
}

function titleOf(md, fallback) {
  return ((md.match(/^# (.*)$/m) || [, fallback])[1] || fallback).replace(/`/g, "");
}

const includes = { architecture: readFileSync(join(root, "site/architecture.svg"), "utf8") };

function expandIncludes(md) {
  return md.replace(/<!--\s*include:([a-z-]+)\s*-->/g, (_, name) => `<figure class="arch-fig">${includes[name].replace(/\n\s*/g, " ")}<figcaption>OpenRental's layers: Agents and Providers discover each other's capabilities and exchange resources over a transport. Select a block to open its page.</figcaption></figure>`);
}

function render(md, page, title) {
  md = expandIncludes(md);
  const depth = urlOf(page).split("/").filter(Boolean).length;
  const up = depth ? "../".repeat(depth) : "./";
  const body = headingIds(rewriteLinks(marked.parse(md, { gfm: true }), page));
  return template
    .replaceAll("{{title}}", title)
    .replaceAll("{{root}}", up)
    .replace("{{nav}}", renderNav(page))
    .replace("{{content}}", body);
}

function writePage(url, html) {
  mkdirSync(join(out, url), { recursive: true });
  writeFileSync(join(out, url, "index.html"), html);
}

for (const page of pages) {
  const md = readFileSync(join(root, page), "utf8");
  writePage(urlOf(page), render(md, page, page === "site/home.md" ? "Home" : titleOf(md, page)));
}

for (const dir of ["schemas", "services"]) {
  if (existsSync(join(root, dir))) cpSync(join(root, dir), join(out, dir), { recursive: true });
}
for (const f of readdirSync(join(root, "examples/provider-extensions"))) {
  cpSync(join(root, "examples/provider-extensions", f), join(out, "spec", VERSION, "provider-extensions", f));
}
cpSync(join(root, "demo"), join(out, "demo"), { recursive: true });
cpSync(join(root, "site/site.css"), join(out, "site.css"));
for (const f of readdirSync(join(root, "site/icons"))) cpSync(join(root, "site/icons", f), join(out, f));
cpSync(join(root, "site/videos"), join(out, "videos"), { recursive: true });
if (existsSync(join(root, "site/llms.txt"))) cpSync(join(root, "site/llms.txt"), join(out, "llms.txt"));

const schemaDir = join(root, "schemas", VERSION);
const schemaRows = readdirSync(schemaDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => {
    const s = JSON.parse(readFileSync(join(schemaDir, f), "utf8"));
    return `| [\`${f}\`](${f}) | ${s.name ? "`" + s.name + "`" : "—"} | ${(s.description || s.title || "").split(". ")[0]} |`;
  })
  .join("\n");
const schemaMd = `# Schemas

JSON Schema 2020-12 for OpenRental \`${VERSION}\`. Each \`$id\` is the URL the
schema is served from. Shared types (envelope, messages, links, amounts,
policies, error responses) are UCP \`2026-08-25\` schemas, referenced at
\`https://ucp.dev/2026-08-25/schemas/\`. Fields carry UCP's \`ucp_request\` and
\`ucp_response\` annotations.

| File | Name | About |
|---|---|---|
${schemaRows}

The REST binding is [rest.openapi.json](/services/${VERSION}/leasing/rest.openapi.json).
`;
writeFileSync(join(out, "schemas", VERSION, "index.html"), render(schemaMd, `schemas/${VERSION}/index.md`, "Schemas"));

writePage("spec", `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${VERSION}/"><a href="${VERSION}/">${VERSION}</a>`);

const missing = [];
const visit = (items) => items.forEach((i) => (i.items ? visit(i.items) : i.page && !pages.includes(i.page) && missing.push(i.page)));
visit(nav.flatMap((e) => (e.group ? e.items : [e])));
if (missing.length) console.warn("nav pages missing:", missing.join(", "));
console.log("built", pages.length, "pages into", out);
