import { PAPER_COLORS } from '../constants/templates';
import { LaserStroke, PaperColor, PaperTemplate, ShapeItem, Stroke } from '../types/models';
import { computeSegmentWidth, distance, isDotStroke } from './geometry';

export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  template: PaperTemplate,
  paperColor: PaperColor,
  transparentBg = false
): void {
  const palette = PAPER_COLORS[paperColor] ?? PAPER_COLORS.white;

  if (!transparentBg) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
  }

  if (template === 'blank') return;

  ctx.save();
  ctx.lineWidth = 1;

  if (template === 'ruled' || template === 'wide-ruled') {
    const gap = template === 'wide-ruled' ? 38 : 28;
    const topMargin = 84;
    const leftMargin = 68;

    // Subtle header rule
    ctx.strokeStyle = palette.lineStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, topMargin - 14);
    ctx.lineTo(width, topMargin - 14);
    ctx.stroke();

    // Horizontal lines
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = topMargin + gap; y < height - 24; y += gap) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Vertical margin line
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(leftMargin + 0.5, 0);
    ctx.lineTo(leftMargin + 0.5, height);
    ctx.stroke();
  } else if (template === 'grid') {
    const step = 28;
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    // Every 5th grid line slightly stronger
    ctx.strokeStyle = palette.lineStrong;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step * 5; x < width; x += step * 5) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = step * 5; y < height; y += step * 5) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
  } else if (template === 'dotted') {
    const step = 26;
    ctx.fillStyle = palette.lineStrong;
    for (let y = step; y < height - 10; y += step) {
      for (let x = step; x < width - 10; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (template === 'cornell') {
    const headerY = 104;
    const cueX = Math.round(width * 0.29);
    const summaryY = Math.round(height * 0.84);
    const gap = 28;

    // Horizontal lines in note area
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = headerY + gap; y < summaryY; y += gap) {
      ctx.moveTo(cueX, y + 0.5);
      ctx.lineTo(width - 28, y + 0.5);
    }
    // Subtle summary lines
    for (let y = summaryY + 32; y < height - 24; y += gap) {
      ctx.moveTo(32, y + 0.5);
      ctx.lineTo(width - 32, y + 0.5);
    }
    ctx.stroke();

    // Subtle Cornell structural lines
    ctx.strokeStyle = palette.margin;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(28, headerY + 0.5);
    ctx.lineTo(width - 28, headerY + 0.5);
    ctx.moveTo(cueX + 0.5, headerY);
    ctx.lineTo(cueX + 0.5, summaryY);
    ctx.moveTo(28, summaryY + 0.5);
    ctx.lineTo(width - 28, summaryY + 0.5);
    ctx.stroke();

    // Subtle labels
    ctx.fillStyle = palette.isDark ? 'rgba(241,245,249,0.32)' : 'rgba(71,85,105,0.45)';
    ctx.font = '600 10px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('GỢI Ý / TỪ KHÓA', 36, headerY + 18);
    ctx.fillText('GHI CHÚ CHÍNH', cueX + 12, headerY + 18);
    ctx.fillText('TÓM TẮT', 36, summaryY + 18);
  } else if (template === 'todo') {
    const gap = 38;
    const startY = 104;
    const boxX = 48;
    const boxSize = 16;

    ctx.strokeStyle = palette.lineStrong;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(32, startY - 18);
    ctx.lineTo(width - 32, startY - 18);
    ctx.stroke();

    ctx.fillStyle = palette.isDark ? 'rgba(241,245,249,0.38)' : 'rgba(71,85,105,0.5)';
    ctx.font = '700 11px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('DANH SÁCH CÔNG VIỆC', 48, startY - 28);

    for (let y = startY + gap; y < height - 40; y += gap) {
      // Checkbox
      ctx.strokeStyle = palette.lineStrong;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, y - boxSize + 2, boxSize, boxSize, 4);
      ctx.stroke();

      // Line
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX + boxSize + 14, y + 4.5);
      ctx.lineTo(width - 44, y + 4.5);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  isDarkPaper = false
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = stroke.tool === 'highlighter' ? 'butt' : 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

  if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = isDarkPaper ? 'screen' : 'multiply';
    ctx.globalAlpha = isDarkPaper ? Math.min(0.35, stroke.opacity) : stroke.opacity;
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    if (isDotStroke(stroke)) {
      const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
      const cy = pts.reduce((sum, p) => sum + p.y, 0) / pts.length;
      ctx.arc(cx, cy, stroke.width * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Pen rendering
  if (stroke.penStyle === 'pencil') {
    ctx.globalAlpha = stroke.opacity * 0.72;
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = 0.6;
  } else if (stroke.penStyle === 'brush') {
    ctx.globalAlpha = stroke.opacity * 0.94;
  } else {
    ctx.globalAlpha = stroke.opacity;
  }

  if (isDotStroke(stroke)) {
    const cx = pts.reduce((sum, p) => sum + p.x, 0) / pts.length;
    const cy = pts.reduce((sum, p) => sum + p.y, 0) / pts.length;
    const avgP = pts.reduce((sum, p) => sum + p.pressure, 0) / pts.length;
    const radius = Math.max(
      1.2,
      stroke.width * (stroke.penStyle === 'ballpoint' ? 0.55 : 0.48 + Math.min(1, avgP) * 0.35)
    );
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stroke.penStyle === 'ballpoint') {
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Variable-width smooth curve (fountain, brush, pencil)
  // Draw small anchor dot at stroke start so short diacritics stay crisp
  ctx.beginPath();
  ctx.arc(pts[0].x, pts[0].y, Math.max(0.8, stroke.width * 0.35), 0, Math.PI * 2);
  ctx.fill();

  let prevMidX = pts[0].x;
  let prevMidY = pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = i === pts.length - 1 ? curr.x : (prev.x + curr.x) * 0.5;
    const midY = i === pts.length - 1 ? curr.y : (prev.y + curr.y) * 0.5;

    ctx.lineWidth = computeSegmentWidth(stroke.width, stroke.penStyle, prev, curr);
    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    ctx.stroke();

    prevMidX = midX;
    prevMidY = midY;
  }

  // Extra soft grain pass for pencil style
  if (stroke.penStyle === 'pencil') {
    ctx.globalAlpha = stroke.opacity * 0.25;
    ctx.lineWidth = Math.max(0.6, stroke.width * 0.55);
    ctx.beginPath();
    ctx.moveTo(pts[0].x + 0.6, pts[0].y + 0.4);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x + (i % 2 === 0 ? 0.6 : -0.4), pts[i].y + 0.4);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: ShapeItem): void {
  const { x1, y1, x2, y2, type, strokeColor, strokeWidth, fillColor, dashed, opacity } = shape;
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) {
    ctx.setLineDash([Math.max(6, strokeWidth * 2.4), Math.max(4, strokeWidth * 1.8)]);
  }

  ctx.beginPath();
  if (type === 'line') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (type === 'arrow') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Solid arrowhead
    ctx.setLineDash([]);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(10, strokeWidth * 4.2);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  } else if (type === 'rect') {
    ctx.rect(left, top, width, height);
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (type === 'roundRect') {
    const r = Math.min(18, width * 0.2, height * 0.2);
    ctx.roundRect(left, top, width, height, r);
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (type === 'ellipse') {
    ctx.ellipse(left + width / 2, top + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (type === 'triangle') {
    ctx.moveTo(left + width / 2, top);
    ctx.lineTo(left + width, top + height);
    ctx.lineTo(left, top + height);
    ctx.closePath();
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (type === 'star') {
    const cx = left + width / 2;
    const cy = top + height / 2;
    const outerRx = width / 2;
    const outerRy = height / 2;
    const innerRx = outerRx * 0.42;
    const innerRy = outerRy * 0.42;
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const angle = (Math.PI / spikes) * i - Math.PI / 2;
      const rx = i % 2 === 0 ? outerRx : innerRx;
      const ry = i % 2 === 0 ? outerRy : innerRy;
      const px = cx + Math.cos(angle) * rx;
      const py = cy + Math.sin(angle) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fillColor) {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function drawLaserStroke(
  ctx: CanvasRenderingContext2D,
  stroke: LaserStroke,
  alpha: number
): void {
  const pts = stroke.points;
  if (pts.length === 0 || alpha <= 0) return;

  const isDot =
    pts.length === 1 ||
    pts.every((p) => distance(pts[0], p) < Math.max(1.5, stroke.width * 0.4));

  const tracePath = () => {
    ctx.beginPath();
    if (isDot) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      ctx.arc(cx, cy, Math.max(2, stroke.width * 0.55), 0, Math.PI * 2);
      return;
    }
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Layer 1: Wide outer neon halo
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.shadowColor = stroke.color;
  ctx.shadowBlur = stroke.width * 3.2;
  ctx.globalAlpha = alpha * 0.42;
  ctx.lineWidth = stroke.width * 2.4;
  tracePath();
  if (isDot) ctx.fill();
  else ctx.stroke();

  // Layer 2: Mid vivid color glow
  ctx.shadowBlur = stroke.width * 1.6;
  ctx.globalAlpha = alpha * 0.9;
  ctx.lineWidth = stroke.width * 1.25;
  tracePath();
  if (isDot) ctx.fill();
  else ctx.stroke();

  // Layer 3: Crisp white luminous core
  ctx.shadowBlur = stroke.width * 0.6;
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1.6, stroke.width * 0.48);
  tracePath();
  if (isDot) ctx.fill();
  else ctx.stroke();

  // Glowing tip orb while actively drawing
  if (stroke.finishedAt === null) {
    const tip = pts[pts.length - 1];
    const r = Math.max(7, stroke.width * 1.6);
    const grad = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, stroke.color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
