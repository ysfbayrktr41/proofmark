import { useEffect, useRef, useState, type DragEvent } from "react";
import { Desk, type Result } from "./Desk";
import { EXAMPLE_AD, EXAMPLE_CV } from "./example";
import example from "./example.json";
import type { Match } from "./match";
import { linesFrom, requirementsFrom } from "./parse";
import type { Reply, Request } from "./worker";

const SOURCE = "https://github.com/ysfbayrktr41/proofmark";
const EXAMPLE: Result = example as Result;

type Progress = { step: "starting" } | { step: "download"; loaded: number; total: number } | { step: "reading" };

export default function App() {
  const [mode, setMode] = useState<"result" | "write">("result");
  const [result, setResult] = useState<Result>(EXAMPLE);
  const [ad, setAd] = useState("");
  const [cv, setCv] = useState("");
  const [progress, setProgress] = useState<Progress>();
  const [error, setError] = useState("");
  const worker = useRef<Worker>(undefined);
  const adField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (mode === "write") adField.current?.focus();
  }, [mode]);

  function compare() {
    const requirements = requirementsFrom(ad);
    const lines = linesFrom(cv);
    if (!requirements.length) return setError("No requirements found in the ad. Paste the part that lists what they ask for.");
    if (!lines.length) return setError("The CV is empty. Paste its text or open a PDF.");
    setError("");
    setProgress({ step: "starting" });

    if (!worker.current) worker.current = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const matches: (Match | undefined)[] = requirements.map(() => undefined);
    const fail = (why: string) => {
      worker.current?.terminate();
      worker.current = undefined;
      setProgress(undefined);
      setMode("write");
      setError(why);
    };
    worker.current.onerror = () => fail("The checker stopped unexpectedly. Your text is still here, so you can try again.");
    worker.current.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === "download") setProgress({ step: "download", loaded: data.loaded, total: data.total });
      if (data.type === "reading") {
        setProgress({ step: "reading" });
        setResult({ requirements, lines, matches: [...matches] });
        setMode("result");
        window.scrollTo({ top: 0 });
      }
      if (data.type === "result") {
        matches[data.index] = data.match;
        setResult({ requirements, lines, matches: [...matches] });
      }
      if (data.type === "done") setProgress(undefined);
      if (data.type === "failed") fail("The language models could not be loaded. Check your connection and try again.");
    };
    worker.current.postMessage({ requirements, lines } satisfies Request);
  }

  async function openPdf(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.type !== "application/pdf") return setError("That is not a PDF. Open a PDF, or paste the text of the CV.");
    try {
      const text = await (await import("./pdf")).textOfPdf(file);
      if (!text) return setError("This PDF is a scan, so it has no text to read. Paste the text of the CV instead.");
      setCv(text);
    } catch {
      setError("This PDF could not be opened. It may be locked. Paste the text of the CV instead.");
    }
  }

  const isExample = result === EXAMPLE;
  const busy = progress !== undefined;

  return (
    <>
      <header className="top">
        <span className="brand">Proofmark</span>
        <nav>
          <a href="#how">How it decides</a>
          <a href={SOURCE}>Source code</a>
        </nav>
      </header>

      <main>
        <section className="intro">
          <h1>Does your CV prove it?</h1>
          <div>
            <p>
              Paste a job ad and a CV. For every requirement, Proofmark finds the line that proves it, or tells you there
              isn’t one. Your text never leaves this browser.
            </p>
            {mode === "result" ? (
              <button className="main-action" onClick={() => setMode("write")} disabled={busy}>
                {isExample ? "Check my CV" : "Check another one"}
              </button>
            ) : (
              <button className="link-action" onClick={() => setMode("result")} disabled={busy}>
                Back to {isExample ? "the example" : "the last result"}
              </button>
            )}
          </div>
        </section>

        {mode === "result" ? (
          <Desk result={result} example={isExample} />
        ) : (
          <form
            className="write"
            onSubmit={(e) => {
              e.preventDefault();
              compare();
            }}
          >
            <div className="papers">
              <div className="paper">
                <label htmlFor="ad">Job ad</label>
                <textarea id="ad" ref={adField} value={ad} onChange={(e) => setAd(e.target.value)} disabled={busy} placeholder="Paste the whole ad, or just the list of requirements." />
              </div>
              <div
                className="paper"
                onDragOver={(e: DragEvent) => e.preventDefault()}
                onDrop={(e: DragEvent) => {
                  if (!e.dataTransfer.files.length) return;
                  e.preventDefault();
                  openPdf(e.dataTransfer.files[0]);
                }}
              >
                <div className="label-row">
                  <label htmlFor="cv">CV</label>
                  <label className="file">
                    Open a PDF
                    <input
                      type="file"
                      accept="application/pdf"
                      disabled={busy}
                      onChange={(e) => {
                        openPdf(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
                <textarea id="cv" value={cv} onChange={(e) => setCv(e.target.value)} disabled={busy} placeholder="Paste the text, or drop a PDF here." />
              </div>
            </div>
            <div className="run">
              <button className="main-action" type="submit" disabled={busy}>
                Compare
              </button>
              {!busy && !error && (
                <button
                  type="button"
                  className="link-action"
                  onClick={() => {
                    setAd(EXAMPLE_AD);
                    setCv(EXAMPLE_CV);
                  }}
                >
                  Fill in the example
                </button>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              {busy && <Waiting progress={progress} />}
            </div>
          </form>
        )}

        {mode === "result" && busy && (
          <p className="reading" role="status">
            Reading requirement {Math.min(result.matches.filter(Boolean).length + 1, result.requirements.length)} of {result.requirements.length}
          </p>
        )}
      </main>

      <section className="how" id="how">
        <h2>How it decides</h2>
        <div className="how-text">
          <p>
            Two small language models run in your browser. The first finds the CV lines on the same topic. The second
            reads the closest six and judges whether each one supports the requirement.
          </p>
          <p>
            Rules handle what those models get wrong. Java is not JavaScript, “hoping to learn Docker” is not Docker, and
            A2 is not fluent.
          </p>
          <p>
            Nothing is written for you. If there is no proof, the honest choices are to add a line that is true or to
            leave the gap.
          </p>
        </div>
        <div className="how-numbers">
          <h3>How often it is right</h3>
          <p>Measured once on 50 requirements and five made-up CVs that were written after the rules were finished.</p>
          <table>
            <tbody>
              <tr>
                <th scope="row">Right answer overall</th>
                <td>40 of 50</td>
              </tr>
              <tr>
                <th scope="row">Pointed to a correct line, when there was one</th>
                <td>23 of 32</td>
              </tr>
              <tr>
                <th scope="row">Said nothing was there, when nothing was</th>
                <td>17 of 18</td>
              </tr>
              <tr>
                <th scope="row">Claimed proof that did not exist</th>
                <td>0 of 18</td>
              </tr>
            </tbody>
          </table>
          <p>
            So read the lines yourself before you trust a gap. The test cases, the scores and the mistakes are in the{" "}
            <a href={`${SOURCE}/tree/main/eval`}>eval folder</a>. It works for English text only.
          </p>
        </div>
      </section>

      <footer>
        Built by <a href="https://github.com/ysfbayrktr41">Yusuf Bayraktar</a>. The people and companies in the example are made up.
      </footer>
    </>
  );
}

function Waiting({ progress }: { progress: Progress }) {
  if (progress.step !== "download") return <p role="status">Getting ready…</p>;
  const mb = (n: number) => Math.round(n / 1e6);
  return (
    <div className="download">
      <label htmlFor="download">
        Downloading the two models, {mb(progress.loaded)} of {mb(progress.total)} MB. Your browser keeps them for next time.
      </label>
      <progress id="download" value={progress.loaded} max={progress.total} />
    </div>
  );
}
