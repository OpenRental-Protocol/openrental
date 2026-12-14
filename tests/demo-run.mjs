import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = fileURLToPath(new URL("..", import.meta.url));
const app = readFileSync(root + "demo/app.js", "utf8");
const INIT = "initAsk();route();";
if (!app.includes(INIT)) throw new Error("demo/app.js init line changed");
const checks = readFileSync(root + "tests/demo-checks.js", "utf8");
const stub = readFileSync(root + "tests/dom-stub.js", "utf8");
const code = stub + app.replace(INIT, INIT + "\n" + checks + "\nglobalThis.__examples = collectExamples();\n");
const ctx = { console, globalThis: null };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(code, ctx, { filename: "demo/app.js" });
export const examples = ctx.__examples;
