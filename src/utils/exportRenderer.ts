import { jsPDF } from 'jspdf';
import {
  getStickerById,
  getTapeStyle,
  PAPER_COLORS,
  stickerSvgToDataUrl,
} from '../constants/templates';
import { AssetRecord, Notebook, Page } from '../types/models';
import { drawPaperBackground, drawShape, drawStroke } from './canvasRender';
import { renderPdfPageToCanvas } from './pdfService';

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapVietnameseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let currentLine = '';
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  return lines;
}

export async function renderFullPageToCanvas(
  page: Page,
  assetsMap: Map<string, AssetRecord>,
  scale = 2,
  options?: { includeHiddenTapes?: boolean }
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * scale);
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isDark = PAPER_COLORS[page.paperColor]?.isDark ?? false;

  // 1. Paper / PDF background
  if (page.pdfBg) {
    const pdfAsset = assetsMap.get(page.pdfBg.assetId);
    if (pdfAsset) {
      const pdfCanvas = document.createElement('canvas');
      await renderPdfPageToCanvas(
        pdfAsset.id,
        pdfAsset.data,
        page.pdfBg.pageIndex,
        pdfCanvas,
        page.width,
        page.height,
        scale
      );
      ctx.drawImage(pdfCanvas, 0, 0);
    } else {
      ctx.save();
      ctx.scale(scale, scale);
      drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.scale(scale, scale);
    drawPaperBackground(ctx, page.width, page.height, page.template, page.paperColor);
    ctx.restore();
  }

  ctx.save();
  ctx.scale(scale, scale);

  // 2. Images
  for (const imgItem of page.images) {
    const asset = assetsMap.get(imgItem.assetId);
    if (!asset) continue;
    const blob = new Blob([asset.data], { type: asset.mimeType });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadHtmlImage(url);
      ctx.save();
      ctx.globalAlpha = imgItem.opacity;
      const cx = imgItem.x + imgItem.width / 2;
      const cy = imgItem.y + imgItem.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((imgItem.rotation * Math.PI) / 180);
      ctx.drawImage(img, -imgItem.width / 2, -imgItem.height / 2, imgItem.width, imgItem.height);
      ctx.restore();
    } catch {
      // skip broken image
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // 3. Shapes
  for (const shape of page.shapes) {
    drawShape(ctx, shape);
  }

  // 4. Strokes
  for (const stroke of page.strokes) {
    drawStroke(ctx, stroke, isDark);
  }

  // 5. Stickers
  for (const stk of page.stickers) {
    const def = getStickerById(stk.stickerId);
    if (!def) continue;
    try {
      const img = await loadHtmlImage(stickerSvgToDataUrl(def.svg));
      ctx.save();
      const cx = stk.x + stk.width / 2;
      const cy = stk.y + stk.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((stk.rotation * Math.PI) / 180);
      ctx.drawImage(img, -stk.width / 2, -stk.height / 2, stk.width, stk.height);
      ctx.restore();
    } catch {
      // skip
    }
  }

  // 6. Text boxes
  for (const tb of page.textBoxes) {
    ctx.save();
    if (tb.bgColor && tb.bgColor !== 'transparent') {
      ctx.fillStyle = tb.bgColor;
      ctx.beginPath();
      ctx.roundRect(tb.x, tb.y, tb.width, tb.height, 6);
      ctx.fill();
    }
    const fontWeight = tb.bold ? '700' : '400';
    const fontStyle = tb.italic ? 'italic' : 'normal';
    ctx.font = `${fontStyle} ${fontWeight} ${tb.fontSize}px ${tb.fontFamily}`;
    ctx.fillStyle = tb.color;
    ctx.textBaseline = 'top';

    const pad = 6;
    const maxW = Math.max(20, tb.width - pad * 2);
    const lines = wrapVietnameseText(ctx, tb.text, maxW);
    const lineHeight = tb.fontSize * 1.42;

    lines.forEach((line, idx) => {
      const y = tb.y + pad + idx * lineHeight;
      if (y > tb.y + tb.height + lineHeight) return;
      let x = tb.x + pad;
      ctx.textAlign = tb.align;
      if (tb.align === 'center') x = tb.x + tb.width / 2;
      if (tb.align === 'right') x = tb.x + tb.width - pad;
      ctx.fillText(line, x, y);
    });
    ctx.restore();
  }

  // 7. Study tapes
  if (options?.includeHiddenTapes !== false) {
    for (const tape of page.tapes) {
      if (tape.revealed) continue;
      const st = getTapeStyle(tape.styleId);
      ctx.save();
      ctx.fillStyle = st.bg;
      ctx.strokeStyle = st.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tape.x, tape.y, tape.width, tape.height, 4);
      ctx.fill();
      ctx.stroke();

      if (tape.label) {
        ctx.fillStyle = st.textColor;
        ctx.font = '600 12px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tape.label, tape.x + tape.width / 2, tape.y + tape.height / 2);
      }
      ctx.restore();
    }
  }

  ctx.restore();
  return canvas;
}

export async function exportPageAsPng(
  page: Page,
  assetsMap: Map<string, AssetRecord>,
  filename: string
): Promise<void> {
  const canvas = await renderFullPageToCanvas(page, assetsMap, 2);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportNotebookAsPdf(
  notebook: Notebook,
  pages: Page[],
  assetsMap: Map<string, AssetRecord>
): Promise<void> {
  if (pages.length === 0) return;

  const sorted = [...pages].sort((a, b) => a.order - b.order);
  const first = sorted[0];
  const doc = new jsPDF({
    orientation: first.width > first.height ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [first.width * 0.75, first.height * 0.75],
    compress: true,
  });

  for (let i = 0; i < sorted.length; i++) {
    const page = sorted[i];
    const wPt = page.width * 0.75;
    const hPt = page.height * 0.75;
    if (i > 0) {
      doc.addPage([wPt, hPt], page.width > page.height ? 'landscape' : 'portrait');
    }
    const canvas = await renderFullPageToCanvas(page, assetsMap, 2, {
      includeHiddenTapes: false,
    });
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    doc.addImage(imgData, 'JPEG', 0, 0, wPt, hPt, undefined, 'FAST');
  }

  const safeName = notebook.title.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'KiloNote';
  doc.save(`${safeName}.pdf`);
}
