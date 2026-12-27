import { match, type Match } from "./match";
import { loadModels } from "./models";

export type Request = { requirements: string[]; lines: string[] };
export type Reply =
  | { type: "download"; loaded: number; total: number }
  | { type: "reading" }
  | { type: "result"; index: number; match: Match }
  | { type: "done" }
  | { type: "failed"; message: string };

const send = (r: Reply) => postMessage(r);
let models: ReturnType<typeof loadModels> | undefined;

onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    models ??= loadModels((loaded, total) => send({ type: "download", loaded, total }));
    const score = await models;
    send({ type: "reading" });
    let index = 0;
    for await (const raw of score(data.requirements, data.lines)) {
      send({ type: "result", index, match: match(data.requirements[index], data.lines, raw) });
      index++;
    }
    send({ type: "done" });
  } catch (error) {
    models = undefined;
    send({ type: "failed", message: error instanceof Error ? error.message : String(error) });
  }
};
