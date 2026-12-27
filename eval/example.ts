/** npm run example   Stores the example's real results, so the page has something to show before any download. */
import { writeFileSync } from "node:fs";
import { EXAMPLE_AD, EXAMPLE_CV } from "../src/example";
import { match } from "../src/match";
import { loadModels } from "../src/models";
import { linesFrom, requirementsFrom } from "../src/parse";

const requirements = requirementsFrom(EXAMPLE_AD);
const lines = linesFrom(EXAMPLE_CV);
const score = await loadModels();
const matches = [];
for await (const raw of score(requirements, lines)) matches.push(match(requirements[matches.length], lines, raw));
writeFileSync(new URL("../src/example.json", import.meta.url), JSON.stringify({ requirements, lines, matches }, null, 1) + "\n");
matches.forEach((m, i) => console.log(m.verdict, m.score.toFixed(2), requirements[i], "=>", m.lines.map((l) => lines[l]).join(" | ")));
