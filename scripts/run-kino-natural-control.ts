import { enterExperimentWorkspace } from "./experiment-workspace.cjs";
enterExperimentWorkspace();
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { buildExperimentPortfolio } from "../lib/kino-experiment-strategies.ts";
import { compilePortfolio } from "../lib/kino-experiment-metrics.ts";
import { randomStream, sampleBalls } from "../lib/kino-bowl-lab.ts";

const runId = process.argv[2];
if (!runId || !/^[a-zA-Z0-9-]+$/.test(runId)) throw new Error("Proporciona un ID de corrida nuevo.");
const output = path.resolve("experiments/natural-control-v1", runId);
await fs.mkdir(path.dirname(output), { recursive: true }); await fs.mkdir(output);
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const protocol = await fs.readFile("protocol.md", "utf8");
const files = ["scripts/run-kino-natural-control.ts", "scripts/experiment-workspace.cjs", "lib/kino-experiment-strategies.ts", "lib/kino-experiment-metrics.ts", "lib/kino-bowl-lab.ts", "lib/super-kino-v133.ts"];
const sources = await Promise.all(files.map(async file => ({ file, content: await fs.readFile(new URL(`../${file}`, import.meta.url), "utf8") })));
const frozen = Array.from({ length: 3 }, (_, index) => {
  const seed = `natural-control-v1/replicate-${index}`;
  return { seed, uniform: buildExperimentPortfolio("uniform", seed), baseline: buildExperimentPortfolio("v133-production", seed) };
});
const metadata = { version: "natural-control-v1", node: process.version, drawsPerReplicate: 20_000, operational: false, historicalDraws: 0,
  codeSha256: sha(JSON.stringify(sources)), protocolSha256: sha(protocol), portfoliosSha256: sha(JSON.stringify(frozen)) };
await fs.writeFile(path.join(output, "frozen.json"), JSON.stringify({ metadata, frozen, protocol, sources }, null, 2), { flag: "wx" });
const results = frozen.map(pair => {
  const evaluate = [compilePortfolio(pair.uniform), compilePortfolio(pair.baseline)];
  const random = randomStream(`${pair.seed}/draws`), counts = [0, 0], eight = [0, 0], max = [0, 0], means = [0, 0];
  let sum = 0, squares = 0;
  for (let i = 0; i < metadata.drawsPerReplicate; i++) {
    const draw = sampleBalls(random, Array<number>(84).fill(1));
    const rows = evaluate.map(fn => fn(draw));
    rows.forEach((row, index) => { counts[index] += Number(row.atLeast7); eight[index] += Number(row.atLeast8); max[index] += row.maxHits; means[index] += row.meanHits; });
    const difference = Number(rows[0].atLeast7) - Number(rows[1].atLeast7); sum += difference; squares += difference * difference;
  }
  const n = metadata.drawsPerReplicate, difference = sum / n, se = Math.sqrt(Math.max(0, squares - n * difference * difference) / (n - 1) / n);
  return { seed: pair.seed, n, methods: ["uniform", "v133-production"].map((name, index) => ({ name, seven: counts[index], eight: eight[index], meanMax: max[index] / n, meanHits: means[index] / n })),
    difference, conditionalInterval: [difference - 2.394 * se, difference + 2.394 * se] };
});
const followUpOnly = results.every(row => row.difference >= 0.01 && row.conditionalInterval[0] > 0);
const report = { metadata, results, followUpOnly, activation: "none", conclusion: followUpOnly ? "Follow-up validation required; no activation." : "No evidence meeting the prespecified improvement criterion; no adoption or equivalence claim." };
await fs.writeFile(path.join(output, "results.json"), JSON.stringify(report, null, 2), { flag: "wx" });
console.log(JSON.stringify(report, null, 2));
