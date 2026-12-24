import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { checkStaticOutput } from "../scripts/check-static-output.ts";

async function fixture(run: (root: string) => Promise<void>) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "analisis-static-check-"));
  try {
    await fs.writeFile(path.join(root, "vercel.json"), await fs.readFile(new URL("../vercel.json", import.meta.url)));
    await fs.mkdir(path.join(root, "out"));
    await fs.writeFile(path.join(root, "out/index.html"), '<script src="/app.js"></script>');
    await fs.writeFile(path.join(root, "out/app.js"), "document.title='fixture';");
    await run(root);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
}

test("Vercel release is static and its artifact check is read-only", () => fixture(async root => {
  const before = await fs.readFile(path.join(root, "out/app.js"), "utf8");
  const result = await checkStaticOutput(root);
  assert.equal(result.ok, true); assert.equal(result.runtimeEntries, 0); assert.equal(result.files, 2);
  assert.equal(await fs.readFile(path.join(root, "out/app.js"), "utf8"), before);
}));

test("runtime configuration, server entries and uploaded operational records block a release", async () => {
  for (const key of ["functions", "crons", "proxy", "rewrites"]) await fixture(async root => {
    const file = path.join(root, "vercel.json"), config = JSON.parse(await fs.readFile(file, "utf8"));
    config[key] = []; await fs.writeFile(file, JSON.stringify(config));
    await assert.rejects(checkStaticOutput(root), /incompatible/);
  });
  await fixture(async root => {
    await fs.writeFile(path.join(root, "middleware.ts"), "export default () => null;");
    await assert.rejects(checkStaticOutput(root), /Entrada de servidor/);
  });
  await fixture(async root => {
    await fs.mkdir(path.join(root, "out/data"));
    await fs.writeFile(path.join(root, "out/data/results.json"), "[]");
    await assert.rejects(checkStaticOutput(root), /no estático/);
  });
  await fixture(async root => {
    await fs.symlink(path.join(root, "vercel.json"), path.join(root, "out/link.json"));
    await assert.rejects(checkStaticOutput(root), /Enlace/);
  });
});
