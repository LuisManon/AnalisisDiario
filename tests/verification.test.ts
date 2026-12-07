import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const eslint = new ESLint({ cwd });

test("lint rejects correctness defects in server, UI, scripts and browser code", async () => {
  for (const filePath of ["lib/probe.ts", "components/Probe.tsx", "scripts/probe.cjs", "public/probe.js"]) {
    const [result] = await eslint.lintText("const value = 1 ?? 2;", { filePath });
    assert.ok(result.messages.some(message => message.ruleId === "no-constant-binary-expression" && message.severity === 2), filePath);
  }
});

test("lint parses TypeScript and JSX, and cannot be bypassed by inline suppression", async () => {
  const [valid] = await eslint.lintText("export const View = ({value}: {value: string}) => <div>{value}</div>;", { filePath: "components/Probe.tsx" });
  assert.equal(valid.errorCount, 0);
  assert.equal(valid.warningCount, 0);
  const [invalid] = await eslint.lintText("// eslint-disable-next-line no-constant-binary-expression\nconst value = 1 ?? 2;", { filePath: "lib/probe.ts" });
  assert.ok(invalid.messages.some(message => message.ruleId === "no-constant-binary-expression" && message.severity === 2));
});

test("lint covers real source and tests while excluding generated build output", async () => {
  for (const path of ["lib/game.ts", "components/AppShell.tsx", "app/api/results/route.ts", "tests/loto-portfolio-view.test.ts", "scripts/automate-portfolios.ts"]) {
    assert.equal(await eslint.isPathIgnored(path), false, path);
  }
  assert.equal(await eslint.isPathIgnored(".next/types/routes.d.ts"), true);
  assert.equal(await eslint.isPathIgnored("next-env.d.ts"), true);
});
