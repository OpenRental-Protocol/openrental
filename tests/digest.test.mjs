import { test } from "node:test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
  });
}

test("Content-Digest in HTTP examples matches the body shown", () => {
  const wrong = [];
  for (const file of walk(join(root, "spec"))) {
    const md = readFileSync(file, "utf8");
    for (const m of md.matchAll(/```http\n([\s\S]*?)```/g)) {
      const text = m[1];
      const header = text.match(/^Content-Digest: sha-256=:([^:]+):$/m);
      if (!header) continue;
      const i = text.search(/\n\s*\n/);
      if (i < 0) continue;
      const body = text.slice(i).replace(/^\s*\n/, "").replace(/\n$/, "");
      const digest = createHash("sha256").update(body).digest("base64");
      if (digest !== header[1]) wrong.push(`${file.slice(root.length)}: ${header[1]} should be ${digest}`);
    }
  }
  if (wrong.length) throw new Error(wrong.join("\n"));
});
