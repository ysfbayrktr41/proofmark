/** npm run eval [set ...]   Runs the same code the page runs and prints the scores */
import { readFileSync } from "node:fs";
import { match, type Match } from "../src/match";
import { loadModels } from "../src/models";

type Case = { id: string; split: string; cv: string[]; requirements: { text: string; proof: number[] }[] };
const cases: Case[] = JSON.parse(readFileSync(new URL("./cases.json", import.meta.url), "utf8"));
const wanted = process.argv.slice(2);
// Four threads each, so that the sets can run side by side without slowing each other down
const score = await loadModels(undefined, { intraOpNumThreads: 4 });

type Row = { split: string; text: string; proof: number[]; found: Match; cv: string[] };
const rows: Row[] = [];
for (const c of cases.filter((c) => !wanted.length || wanted.includes(c.split))) {
  let i = 0;
  for await (const raw of score(c.requirements.map((r) => r.text), c.cv)) {
    const r = c.requirements[i++];
    rows.push({ split: c.split, ...r, found: match(r.text, c.cv, raw), cv: c.cv });
  }
}

const share = (n: number, of: number) => ({ n, of, percent: Math.round((100 * n) / of) });
const results: Record<string, unknown> = {};
for (const split of new Set(rows.map((r) => r.split))) {
  const R = rows.filter((r) => r.split === split);
  const real = R.filter((r) => r.proof.length);
  const missing = R.filter((r) => !r.proof.length);
  const right = (r: Row) => r.proof.includes(r.found.lines[0]);
  results[split] = {
    requirements: R.length,
    correct: share(real.filter(right).length + missing.filter((r) => r.found.verdict === "none").length, R.length),
    lineFound: share(real.filter(right).length, real.length),
    missingReported: share(missing.filter((r) => r.found.verdict === "none").length, missing.length),
    falseProof: share(missing.filter((r) => r.found.verdict === "proof").length, missing.length),
  };
  if (process.env.SHOW !== "0")
    for (const r of R)
      if (r.proof.length ? !right(r) : r.found.verdict !== "none")
        console.log(`${split} ${r.found.verdict.padEnd(6)} ${r.found.score.toFixed(2)} ${r.text} => ${r.cv[r.found.lines[0]] ?? "-"}${r.proof.length ? "" : "  [nothing in CV]"}`);
}
console.log(JSON.stringify(results, null, 1));
