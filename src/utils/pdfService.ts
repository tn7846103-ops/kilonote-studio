import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DEFAULT_PAGE_WIDTH } from '../types/models';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const docCache = new Map<string, pdfjsLib.PDFDocumentProxy>();
const activeTasks = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();

export async function getPdfDocument(
  assetId: string,
  arrayBuffer: ArrayBuffer
): Promise<pdfjsLib.PDFDocumentProxy> {
  const cached = docCache.get(assetId);
  if (cached) return cached;

  // Clone buffer so pdf.js worker transferring doesn't detach the stored buffer
  const copy = arrayBuffer.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const doc = await loadingTask.promise;
  docCache.set(assetId, doc);
  return doc;
}

export function clearPdfCache(assetId?: string): void {
  if (assetId) {
    const doc = docCache.get(assetId);
    if (doc) {
      doc.destroy().catch(() => {});
      docCache.delete(assetId);
    }
    return;
  }
  for (const doc of docCache.values()) {
    doc.destroy().catch(() => {});
  }
  docCache.clear();
}

export async function renderPdfPageToCanvas(
  assetId: string,
  arrayBuffer: ArrayBuffer,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  dpiScale = 1
): Promise<void> {
  const prevTask = activeTasks.get(canvas);
  if (prevTask) {
    try {
      prevTask.cancel();
    } catch {
      // ignore cancel race
    }
  }

  const doc = await getPdfDocument(assetId, arrayBuffer);
  const pageNumber = Math.max(1, Math.min(doc.numPages, pageIndex + 1));
  const pdfPage = await doc.getPage(pageNumber);

  const baseViewport = pdfPage.getViewport({ scale: 1 });
  const fitScale = Math.min(targetWidth / baseViewport.width, targetHeight / baseViewport.height);
  const finalScale = fitScale * dpiScale;
  const viewport = pdfPage.getViewport({ scale: finalScale });

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = Math.round(targetWidth * dpiScale);
  canvas.height = Math.round(targetHeight * dpiScale);

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Center PDF page inside target canvas
  const offsetX = (canvas.width - viewport.width) / 2;
  const offsetY = (canvas.height - viewport.height) / 2;
  ctx.translate(offsetX, offsetY);

  const renderTask = pdfPage.render({
    canvasContext: ctx,
    viewport,
  });
  activeTasks.set(canvas, renderTask);

  try {
    await renderTask.promise;
  } catch (err: unknown) {
    const isCancel =
      err && typeof err === 'object' && 'name' in err && err.name === 'RenderingCancelledException';
    if (!isCancel) throw err;
  } finally {
    ctx.restore();
    if (activeTasks.get(canvas) === renderTask) {
      activeTasks.delete(canvas);
    }
  }
}

export interface ImportedPdfInfo {
  arrayBuffer: ArrayBuffer;
  name: string;
  pageCount: number;
  pageSizes: { width: number; height: number }[];
}

export async function inspectPdfFile(file: File): Promise<ImportedPdfInfo> {
  const arrayBuffer = await file.arrayBuffer();
  const copy = arrayBuffer.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const doc = await loadingTask.promise;
  const pageSizes: { width: number; height: number }[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const ratio = vp.height / vp.width;
    const width = DEFAULT_PAGE_WIDTH;
    const height = Math.round(width * ratio);
    pageSizes.push({ width, height });
  }

  await doc.destroy();
  return {
    arrayBuffer,
    name: file.name,
    pageCount: pageSizes.length,
    pageSizes,
  };
}
