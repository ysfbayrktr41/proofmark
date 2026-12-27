# Proofmark

Paste a job ad and a CV. For every requirement in the ad, Proofmark finds the CV line that proves it, or tells you there isn't one.

**Live:** https://ysfbayrktr41.github.io/proofmark/

![A job ad on the left, a CV on the right, and a line from one requirement to its proof](docs/screenshot.png)

- **Private.** Everything runs in the browser. There is no server, no account and no API key, and the CV is never uploaded.
- **It quotes, it does not write.** Every answer points to a line that is really in the CV.
- **It can say no.** "Nothing found" is an answer, and on unseen test cases it was right 17 of 18 times.

## How it works

1. `parse.ts` splits the ad into requirements and the CV into statements, and joins lines that a PDF broke in half.
2. An embedding model (gte-small) compares each requirement with every CV line and keeps the closest six.
3. A second model (DeBERTa, zero-shot) judges whether each of those lines supports the requirement.
4. `match.ts` combines the two scores with rules for what the models get wrong: product names must match by name, "hoping to learn Docker" is not Docker, and language levels are compared.

Both models run in a web worker with [Transformers.js](https://github.com/huggingface/transformers.js). They are 121 MB together and the browser keeps them after the first use. The example on the front page was computed in advance, so it shows without a download.

## How well it works

It gave the right answer for 40 of 50 requirements in a test set written after the rules were finished. It never claimed proof for a skill that was missing, but it did point to the wrong line several times. [eval/RESULTS.md](eval/RESULTS.md) has the full numbers, the models I compared and the mistakes.

It works for English text only. It does not count years of experience or judge work permits, and says so next to those requirements.

## Run it locally

```bash
npm install
npm run dev     # the page
npm test        # rules and parsing
npm run eval    # accuracy, downloads the models once
```

Built with TypeScript, React, Vite and pdf.js, with help from Claude Code.

## License

[MIT](LICENSE)
