# Evaluation

`cases.json` holds 15 made-up CVs and 149 requirements. For each requirement it lists the CV lines that prove it, or an empty list when none does. A line counts as proof if a recruiter could point at it without guessing. The cases were drafted with Claude Code.

An answer is right when the first line shown is one of the listed lines, or when nothing is listed and the page says "Nothing found".

| Set | Used for | Right | Correct line found | Missing skill reported | False proof |
| --- | --- | --- | --- | --- | --- |
| dev | choosing models, rules and limits | 47 of 49 | 31 of 32 | 16 of 17 | 1 of 17 |
| test | comparing models, seen while writing the skill list | 44 of 50 | 28 of 31 | 16 of 19 | 0 of 19 |
| **final** | **written after the rules were finished, run once** | **40 of 50** | **23 of 32** | **17 of 18** | **0 of 18** |

The final row is the number to trust. The first two are higher because the rules were written while looking at them.

## Models compared

Accuracy on the dev set, with the best limit for each model and no rules:

| Model | Size | Dev |
| --- | --- | --- |
| jina-reranker-v1-tiny | 33 MB | 55% |
| mxbai-rerank-xsmall | 87 MB | 49% |
| ms-marco-MiniLM-L-6 | 23 MB | 53% |
| bge-small | 34 MB | 59% |
| all-MiniLM-L6 | 23 MB | 65% |
| bge-base | 110 MB | 67% |
| deberta-v3-xsmall-zeroshot | 87 MB | 69% |
| gte-small | 34 MB | 71% |
| gte-small + deberta zero-shot | 121 MB | 78% |
| gte-small + deberta zero-shot + rules | 121 MB | 96% |

The rerankers did worst. They are trained to rank search results, and here the hard part is saying that no line is good enough.

## What it gets wrong

On the final set it made ten mistakes:

- Seven times it chose a line from the same field instead of the one with the proof. For "Knowledge of accessibility standards" it chose the usability tests, not the line about WCAG 2.2.
- Twice it missed a skill that the CV describes in other words. "Configured switches and routers" was not enough for "Strong networking fundamentals".
- Once it asked the reader to check a line for a skill that was not there.

One of the seven was a bug: "Czech Technical University" was read as a language skill. It is fixed, and there is a test for it. The final row above still shows the first run. With the fix the set scores 41 of 50.

## Run it

```bash
npm run eval            # all sets
npm run eval -- final   # one set
```
