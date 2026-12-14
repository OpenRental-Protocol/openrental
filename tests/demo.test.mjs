import { test } from "node:test";

test("demo cases, endpoints, FAQ links and error examples build", async () => {
  const { examples } = await import("./demo-run.mjs");
  if (!examples.length) throw new Error("no examples collected");
});
