import type { PDFDocumentProxy } from 'pdfjs-dist';
import { MAX_CANVAS_SIDE, makeCanvas } from './mapImages';

export type PdfDocument = PDFDocumentProxy;

/**
 * KA1: opens a PDF. pdf.js is loaded only now; its worker, fonts and image decoders are part of the app
 * (see vite.config.ts), so this works offline. The legacy build also runs on older iPads.
 */
export async function openPdf(file: Blob): Promise<PdfDocument> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const assets = new URL(`${import.meta.env.BASE_URL}pdfjs/`, window.location.href).href;
  return pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: assets,
    standardFontDataUrl: assets,
  }).promise;
}

/** Renders a page so that its longer side has `side` pixels. */
export async function renderPdfPage(pdf: PdfDocument, pageNumber: number, side: number = MAX_CANVAS_SIDE): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNumber);
  const natural = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: side / Math.max(natural.width, natural.height) });
  // Rounded down, so the canvas stays within the limit of tablets.
  const { canvas } = makeCanvas(Math.floor(viewport.width), Math.floor(viewport.height));
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return canvas;
}
