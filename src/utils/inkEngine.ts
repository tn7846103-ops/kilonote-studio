import { PenStyle, Stroke, StrokePoint } from '../types/models';

export interface Vec2 {
  x: number;
  y: number;
}

const NIB_ANGLE_RAD = (-38 * Math.PI) / 180; // Up-right = thin hairline, down/down-right = thick stroke

/**
 * Lightly smooths raw pointer trajectory while preserving endpoints.
 */
function smoothPoints(points: StrokePoint[]): StrokePoint[] {
  const n = points.length;
  if (n <= 2) return points;
  const out: StrokePoint[] = [points[0]];
  for (let i = 1; i < n - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    out.push({
      x: p0.x * 0.2 + p1.x * 0.6 + p2.x * 0.2,
      y: p0.y * 0.2 + p1.y * 0.6 + p2.y * 0.2,
      pressure: p0.pressure * 0.2 + p1.pressure * 0.6 + p2.pressure * 0.2,
      timestamp: p1.timestamp,
    });
  }
  out.push(points[n - 1]);
  return out;
}

/**
 * Computes per-point stroke half-widths (radii) for fountain pen and brush styles.
 * Combines calligraphic nib angle (-38°), real stylus pressure (when available),
 * drawing velocity, gentle start/end tapering, and EMA smoothing.
 */
export function computeCalligraphicRadii(
  points: StrokePoint[],
  baseWidth: number,
  penStyle: PenStyle
): number[] {
  const n = points.length;
  if (n === 0) return [];
  const baseRadius = Math.max(0.5, baseWidth * 0.5);
  if (n === 1) return [baseRadius];
  if (penStyle === 'ballpoint') return new Array(n).fill(baseRadius);

  // Check if stylus delivers real pressure variation
  const hasRealPressure = points.some((p) => Math.abs(p.pressure - 0.5) > 0.04);

  // Cumulative arc length for natural start/end tapering
  const cumLen: number[] = [0];
  for (let i = 1; i < n; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const totalLen = cumLen[n - 1];

  const rawRadii: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const segLen = Math.hypot(dx, dy);
    const dt = Math.max(1, next.timestamp - prev.timestamp);
    const speed = segLen / dt; // px/ms

    // Velocity factor: slower = slightly fuller, faster = sharper/thinner
    const velocityFactor = Math.max(0.52, Math.min(1.22, 1.18 - speed * 0.34));
    const pressureFactor = hasRealPressure
      ? Math.max(0.32, Math.min(1.55, 0.28 + points[i].pressure * 1.25))
      : velocityFactor;

    let styleMultiplier = 1;
    if (penStyle === 'fountain') {
      // Calligraphic nib modulation:
      // Moving along -38° (up-right): sin = 0 -> thin hairline (~0.26×)
      // Moving perpendicular +52° (down-right / vertical down): sin = 1 -> thick (~1.58×)
      const angle = segLen > 0.01 ? Math.atan2(dy, dx) : NIB_ANGLE_RAD + Math.PI / 2;
      const nibFactor = Math.abs(Math.sin(angle - NIB_ANGLE_RAD));
      const nibCurve = Math.pow(nibFactor, 1.15); // crisp contrast between thin & thick
      const nibMultiplier = 0.26 + 1.32 * nibCurve;
      styleMultiplier = nibMultiplier * (0.62 + 0.38 * pressureFactor);
    } else if (penStyle === 'brush') {
      const angle = segLen > 0.01 ? Math.atan2(dy, dx) : Math.PI / 2;
      const nibFactor = Math.abs(Math.sin(angle - NIB_ANGLE_RAD));
      styleMultiplier = (0.24 + 0.95 * nibFactor) * (0.4 + 0.95 * pressureFactor);
      styleMultiplier = Math.max(0.22, Math.min(1.85, styleMultiplier));
    } else {
      // pencil
      styleMultiplier = 0.72 + 0.38 * pressureFactor;
    }

    // Gentle start/end taper for long enough strokes
    let taper = 1;
    if (totalLen > 14 && (penStyle === 'fountain' || penStyle === 'brush')) {
      const taperInLen = Math.min(18, totalLen * 0.14);
      const taperOutLen = Math.min(28, totalLen * 0.22);
      const dStart = cumLen[i];
      const dEnd = totalLen - cumLen[i];
      if (dStart < taperInLen) {
        taper = Math.min(taper, 0.5 + 0.5 * (dStart / Math.max(1, taperInLen)));
      }
      if (dEnd < taperOutLen) {
        taper = Math.min(taper, 0.35 + 0.65 * (dEnd / Math.max(1, taperOutLen)));
      }
    }

    const minR = penStyle === 'fountain' ? Math.max(0.32, baseRadius * 0.22) : Math.max(0.35, baseRadius * 0.2);
    rawRadii[i] = Math.max(minR, baseRadius * styleMultiplier * taper);
  }

  // Forward-backward EMA smoothing for silky thick-to-thin transitions
  const smoothed = [...rawRadii];
  const alpha = penStyle === 'fountain' ? 0.45 : 0.38;
  for (let i = 1; i < n; i++) {
    smoothed[i] = smoothed[i - 1] * (1 - alpha) + rawRadii[i] * alpha;
  }
  for (let i = n - 2; i >= 0; i--) {
    smoothed[i] = smoothed[i + 1] * (1 - alpha) + smoothed[i] * alpha;
  }
  return smoothed;
}

/**
 * Generates a single closed polygon outline around a variable-width stroke
 * so the entire stroke renders in one fast ctx.fill() call.
 */
export function buildRibbonOutline(
  rawPoints: StrokePoint[],
  baseWidth: number,
  penStyle: PenStyle
): Vec2[] {
  const n = rawPoints.length;
  if (n === 0) return [];
  const pts = n >= 4 ? smoothPoints(rawPoints) : rawPoints;
  const radii = computeCalligraphicRadii(pts, baseWidth, penStyle);

  if (n === 1) {
    const r = radii[0];
    const p = pts[0];
    const circle: Vec2[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      circle.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
    }
    return circle;
  }

  const left: Vec2[] = [];
  const right: Vec2[] = [];
  let lastNx = 0;
  let lastNy = -1;

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);

    let nx = lastNx;
    let ny = lastNy;
    if (len > 0.001) {
      nx = -dy / len;
      ny = dx / len;
      lastNx = nx;
      lastNy = ny;
    }
    const r = radii[i];
    left.push({ x: pts[i].x + nx * r, y: pts[i].y + ny * r });
    right.push({ x: pts[i].x - nx * r, y: pts[i].y - ny * r });
  }

  // Round cap at end
  const endPt = pts[pts.length - 1];
  const endR = radii[radii.length - 1];
  const endCapAngle = Math.atan2(lastNy, lastNx);
  const endCap: Vec2[] = [];
  for (let k = 1; k <= 3; k++) {
    const a = endCapAngle - (k / 4) * Math.PI;
    endCap.push({ x: endPt.x + Math.cos(a) * endR, y: endPt.y + Math.sin(a) * endR });
  }

  // Round cap at start
  const startPt = pts[0];
  const startR = radii[0];
  const dx0 = pts[1].x - pts[0].x;
  const dy0 = pts[1].y - pts[0].y;
  const len0 = Math.hypot(dx0, dy0);
  const nx0 = len0 > 0.001 ? -dy0 / len0 : 0;
  const ny0 = len0 > 0.001 ? dx0 / len0 : -1;
  const startCapAngle = Math.atan2(-ny0, -nx0);
  const startCap: Vec2[] = [];
  for (let k = 1; k <= 3; k++) {
    const a = startCapAngle - (k / 4) * Math.PI;
    startCap.push({ x: startPt.x + Math.cos(a) * startR, y: startPt.y + Math.sin(a) * startR });
  }

  const outline: Vec2[] = [...left, ...endCap];
  for (let i = right.length - 1; i >= 0; i--) {
    outline.push(right[i]);
  }
  outline.push(...startCap);
  return outline;
}

/**
 * Draws a fountain pen or brush stroke as a single filled quadratic ribbon polygon.
 * Dramatically faster and smoother than issuing dozens of individual ctx.stroke() calls.
 */
export function drawRibbonStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  // Keep 2-point ruler / 1.5s straight lines crisp and uniform
  if (pts.length === 2) {
    ctx.lineWidth = Math.max(0.8, stroke.width * 0.85);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    return;
  }

  const outline = buildRibbonOutline(pts, stroke.width, stroke.penStyle);
  if (outline.length < 3) return;

  ctx.beginPath();
  const last = outline[outline.length - 1];
  ctx.moveTo((last.x + outline[0].x) * 0.5, (last.y + outline[0].y) * 0.5);
  for (let i = 0; i < outline.length; i++) {
    const curr = outline[i];
    const next = outline[(i + 1) % outline.length];
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
  }
  ctx.closePath();
  ctx.fill();
}
