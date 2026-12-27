import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

/** Text of a PDF, one row per printed line. Empty when the PDF is a scan. */
export async function textOfPdf(file: File): Promise<string> {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await getDocument({ data: await file.arrayBuffer() }).promise;
  let text = "";
  for (let n = 1; n <= doc.numPages; n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    for (const item of items) if ("str" in item) text += item.str + (item.hasEOL ? "\n" : "");
    text += "\n\n";
  }
  await doc.loadingTask.destroy();
  return text.trim();
}
