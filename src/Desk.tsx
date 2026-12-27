import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Match, Verdict } from "./match";
import { caution } from "./parse";

export type Result = { requirements: string[]; lines: string[]; matches: (Match | undefined)[] };

const LABEL: Record<Verdict, string> = { proof: "Proof", unsure: "Check this", none: "Nothing found" };

function Mark({ verdict }: { verdict?: Verdict }) {
  return (
    <svg className={`mark ${verdict ?? "waiting"}`} viewBox="0 0 24 24" aria-hidden="true">
      {verdict === "proof" && <path d="M4.5 12.5l5 5L19.5 7" />}
      {verdict === "unsure" && <path d="M8.5 9a3.6 3.6 0 1 1 5.4 3.1c-1.3.8-1.9 1.4-1.9 2.9M12 18.8v.2" />}
      {verdict === "none" && <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />}
      {!verdict && <path d="M6 12h12" />}
    </svg>
  );
}

const isSideBySide = () => matchMedia("(min-width: 900px)").matches;

function summary(matches: Result["matches"]) {
  const count = (v: Verdict) => matches.filter((m) => m?.verdict === v).length;
  const [proof, unsure, none] = [count("proof"), count("unsure"), count("none")];
  return [
    `${proof} of ${matches.length} requirements have proof.`,
    unsure ? `${unsure} ${unsure === 1 ? "needs" : "need"} your eye.` : "",
    none ? `For ${none}, the CV shows nothing.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function Desk({ result, example }: { result: Result; example: boolean }) {
  const { requirements, lines, matches } = result;
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const cvPaper = useRef<HTMLDivElement>(null);
  const thread = useRef<SVGSVGElement>(null);
  const found = matches[active];
  const finished = matches.every(Boolean);

  useEffect(() => setActive(0), [requirements]);

  /** Draws the thread from the chosen requirement to its lines, over the gap between the two papers. */
  const draw = useCallback(() => {
    const [svg, root] = [thread.current, desk.current];
    if (!svg || !root) return;
    const box = root.getBoundingClientRect();
    const from = root.querySelector(`[data-requirement="${active}"]`)?.getBoundingClientRect();
    const paths = [...root.querySelectorAll("[data-line].on")].map((el) => {
      const to = el.getBoundingClientRect();
      if (!from || to.left <= from.right) return "";
      const [x1, y1, x2, y2] = [from.right - box.left, from.top + from.height / 2 - box.top, to.left - box.left, to.top + Math.min(to.height / 2, 18) - box.top];
      const bend = (x2 - x1) * 0.55;
      return `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
    });
    svg.replaceChildren(
      ...paths.filter(Boolean).map((d) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", d);
        return p;
      }),
    );
  }, [active]);

  /** Slides the CV sheet so that the proof sits level with the requirement. */
  useLayoutEffect(() => {
    const [root, paper] = [desk.current, cvPaper.current];
    if (!root || !paper) return;
    const row = root.querySelector<HTMLElement>(`[data-requirement="${active}"]`);
    const line = root.querySelector<HTMLElement>("[data-line].on");
    const adPaper = root.querySelector<HTMLElement>(".ad");
    const sideBySide = isSideBySide();
    // Keep the requirements in view next to a longer CV, even when they are taller than the window
    if (adPaper) adPaper.style.top = `${Math.min(16, window.innerHeight - adPaper.offsetHeight - 16)}px`;
    if (row && line && adPaper && sideBySide) {
      const room = Math.max(0, adPaper.offsetHeight - paper.offsetHeight);
      const wanted = row.offsetTop - line.offsetTop;
      paper.style.translate = `0 ${Math.min(room, Math.max(0, wanted))}px`;
    } else if (!sideBySide) paper.style.translate = "";

    let frame = 0;
    const until = performance.now() + 600;
    const follow = () => {
      draw();
      if (performance.now() < until) frame = requestAnimationFrame(follow);
    };
    follow();
    const watcher = new ResizeObserver(draw);
    watcher.observe(root);
    window.addEventListener("scroll", draw, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener("scroll", draw);
    };
  }, [active, found, draw]);

  function choose(i: number) {
    setActive(i);
    if (!isSideBySide()) return; // on a phone the line is quoted under the requirement
    requestAnimationFrame(() =>
      desk.current?.querySelector(".cv [data-line].on")?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      }),
    );
  }

  async function copy() {
    const text = requirements
      .map((r, i) => {
        const m = matches[i]!;
        return [`${LABEL[m.verdict]}: ${r}`, ...m.lines.map((l) => `   "${lines[l]}"`)].join("\n");
      })
      .join("\n\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <>
      <div className="summary">
        <p role="status">{finished ? summary(matches) : "Reading…"}</p>
        {finished && (
          <button className="link-action" onClick={copy}>
            {copied ? "Copied" : "Copy as text"}
          </button>
        )}
      </div>
      <div className="papers" ref={desk}>
        <div className="paper ad">
          <h2>{example ? "What the example ad asks for" : "What the ad asks for"}</h2>
          <ul>
            {requirements.map((r, i) => {
              const m = matches[i];
              const note = caution(r);
              return (
                <li key={i}>
                  <button data-requirement={i} aria-pressed={i === active} onClick={() => choose(i)}>
                    <Mark verdict={m?.verdict} />
                    <span className="what">{r}</span>
                    <span className="verdict">{m ? LABEL[m.verdict] : "Reading"}</span>
                  </button>
                  {i === active && m && (
                    <div className="answer">
                      {m.lines.map((l) => (
                        <blockquote key={l}>{lines[l]}</blockquote>
                      ))}
                      {m.verdict === "none" && <p>No line in the CV supports this. If you have done it, add a line that says so.</p>}
                      {m.verdict === "unsure" && <p>This line is related, but it does not say it outright.</p>}
                      {note && <p>{note}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="paper cv" ref={cvPaper}>
          <h2>{example ? "The example CV" : "The CV"}</h2>
          <ul>
            {lines.map((line, i) => {
              const used = matches.some((m) => m?.verdict === "proof" && m.lines[0] === i);
              const on = found?.lines.includes(i);
              return (
                <li key={i} data-line={i} className={[used && "used", on && "on", on && found?.verdict].filter(Boolean).join(" ")}>
                  <span>{line}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <svg className="thread" ref={thread} aria-hidden="true" />
      </div>
    </>
  );
}
