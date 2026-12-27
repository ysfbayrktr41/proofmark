import { AutoModelForSequenceClassification, AutoTokenizer, pipeline, type ProgressInfo } from "@huggingface/transformers";
import { shortlist, type RawScores } from "./match";

/** Finds lines on the same topic. Small and quick, reads every line. */
const EMBEDDER = "Xenova/gte-small";
/** Decides whether a line really supports a requirement. Slower, reads the shortlist only. */
const JUDGE = "MoritzLaurer/deberta-v3-xsmall-zeroshot-v1.1-all-33";

export async function loadModels(onDownload?: (loaded: number, total: number) => void, session_options = {}) {
  const files = new Map<string, [number, number]>();
  const progress_callback = (p: ProgressInfo) => {
    if (p.status !== "progress") return;
    files.set(p.file, [p.loaded, p.total]);
    const sum = (k: 0 | 1) => [...files.values()].reduce((s, f) => s + f[k], 0);
    onDownload?.(sum(0), sum(1));
  };
  const options = { dtype: "q8", progress_callback, session_options } as const;
  const [embedder, tokenizer, judge] = await Promise.all([
    pipeline("feature-extraction", EMBEDDER, options),
    AutoTokenizer.from_pretrained(JUDGE),
    AutoModelForSequenceClassification.from_pretrained(JUDGE, options),
  ]);
  const labels = (judge.config as unknown as { label2id: Record<string, number> }).label2id;
  const yes = labels[Object.keys(labels).find((l) => l.toLowerCase() === "entailment")!];

  async function embed(texts: string[]): Promise<number[][]> {
    return (await embedder(texts, { pooling: "mean", normalize: true })).tolist();
  }

  async function support(requirement: string, lines: string[]): Promise<number[]> {
    const claim = `The candidate meets this requirement: ${requirement}`;
    const input = tokenizer(lines.map((l) => `The candidate's CV says: ${l}`), {
      text_pair: lines.map(() => claim),
      padding: true,
      truncation: true,
    });
    const { logits } = await judge(input);
    return (logits.tolist() as number[][]).map((row) => {
      const e = row.map(Math.exp);
      return e[yes] / e.reduce((a, b) => a + b, 0);
    });
  }

  /** Scores one requirement at a time, so the page can show results as they arrive. */
  return async function* score(requirements: string[], lines: string[]): AsyncGenerator<RawScores> {
    const lineVectors = await embed(lines);
    for (const requirement of requirements) {
      const [v] = await embed([requirement]);
      const similarity = lineVectors.map((l) => l.reduce((s, x, i) => s + x * v[i], 0));
      const close = shortlist(requirement, lines, similarity);
      const judged = await support(requirement, close.map((i) => lines[i]));
      const all: RawScores["support"] = lines.map(() => undefined);
      close.forEach((line, k) => (all[line] = judged[k]));
      yield { similarity, support: all };
    }
  };
}
