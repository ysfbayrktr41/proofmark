import { caution } from "./parse";
import { findTerms, isField, languagesAsked, languagesStated } from "./terms";

export type Verdict = "proof" | "unsure" | "none";
export type Match = {
  verdict: Verdict;
  /** CV lines, best first. Empty when nothing is close. */
  lines: number[];
  score: number;
};

/** What the two models say about one requirement and every CV line. */
export type RawScores = {
  /** Cosine similarity from the embedding model. */
  similarity: number[];
  /** Probability that the line supports the requirement; undefined for lines that were not read closely. */
  support: (number | undefined)[];
};

/** Chosen on the development half of eval/cases.json. See eval/RESULTS.md. */
export const LIMITS = { unsure: 0.3, proof: 0.5 };

const WISH = /\b(interested in|(?:want|wants|wanting|eager|keen|hoping|hope|planning|plan|plans|like|love) to|currently) (learn|learning|study|try|explore|get into)/i;
const EXAMPLES = /\b(such as|e\.g\.|for example|or similar|similar|or another)\b/i;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** gte-small puts unrelated sentences near 0.74, so stretch the useful range to 0..1. */
const stretch = (similarity: number) => clamp((similarity - 0.74) / 0.16);

/** How many lines per requirement the slower model reads. */
export const SHORTLIST = 6;

export function shortlist(requirement: string, lines: string[], similarity: number[]): number[] {
  const wanted = findTerms(requirement).named;
  const names = (line: string) => [...findTerms(line).implied].some((t) => wanted.has(t));
  return lines
    .map((line, i) => ({ i, rank: similarity[i] + (names(line) ? 1 : 0) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, SHORTLIST)
    .map(({ i }) => i);
}

function scoreLine(requirement: string, line: string, similarity: number, support = 0): number {
  if (WISH.test(line)) return 0.1; // wanting to learn something is not having done it

  const languages = languagesAsked(requirement);
  if (languages.length) {
    const stated = languagesStated(line);
    const known = languages.filter((l) => stated.has(l.name));
    if (!known.length) return 0.1;
    if (known.some((l) => (stated.get(l.name) ?? 7) < l.level)) return 0.15;
    if (known.some((l) => stated.get(l.name) === undefined)) return 0.35; // "Czech Technical University" is not a language skill
    return known.length === languages.length ? 0.95 : 0.4;
  }

  const base = (stretch(similarity) + support) / 2;
  const wanted = findTerms(requirement).named;
  if (!wanted.size) return base;
  const has = [...findTerms(line).implied].some((t) => wanted.has(t));
  if (has) return 0.5 + base / 2;
  if ([...wanted].every(isField)) return base * 0.8;
  return base * (EXAMPLES.test(requirement) ? 0.7 : 0.4);
}

export function match(requirement: string, lines: string[], raw: RawScores): Match {
  const scored = lines
    .map((line, i) => ({ i, score: scoreLine(requirement, line, raw.similarity[i], raw.support[i]) }))
    .sort((a, b) => b.score - a.score);
  const score = scored[0]?.score ?? 0;
  const verdict: Verdict = score >= LIMITS.proof && !caution(requirement) ? "proof" : score >= LIMITS.unsure ? "unsure" : "none";
  return {
    verdict,
    score,
    lines: verdict === "none" ? [] : scored.filter((s) => s.score >= LIMITS.unsure && s.score >= score - 0.12).slice(0, 3).map((s) => s.i),
  };
}
