import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test("site builds with every nav page and no broken links or anchors", () => {
  const log = execFileSync("node", [join(root, "site/build.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (/nav pages missing/.test(log)) throw new Error(log);
  const html = walk(dist).filter((p) => p.endsWith(".html") && !p.includes(`${join(dist, "demo")}`));
  const ids = new Map();
  const idsOf = (file) => {
    if (!ids.has(file)) ids.set(file, new Set([...readFileSync(file, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
    return ids.get(file);
  };
  const broken = [];
  for (const file of html) {
    const text = readFileSync(file, "utf8");
    for (const [, href] of text.matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|mailto:|data:)/.test(href)) continue;
      const [withQuery, hash] = href.split("#");
      const path = withQuery.split("?")[0];
      let target = path ? normalize(join(dirname(file), path)) : file;
      if (path && (path.endsWith("/") || !/\.[a-z0-9]+$/i.test(path))) target = join(target, "index.html");
      if (!existsSync(target)) { broken.push(`${file.slice(dist.length)} → ${href} (no file)`); continue; }
      if (hash && target.endsWith(".html") && !idsOf(target).has(hash)) broken.push(`${file.slice(dist.length)} → ${href} (no anchor)`);
    }
  }
  if (broken.length) throw new Error(`${broken.length} broken links:\n` + [...new Set(broken)].join("\n"));
});
