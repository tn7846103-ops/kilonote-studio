import { RulerState, ShapeItem, Stroke, StrokePoint } from '../types/models';
import { createId } from '../db/storage';

export interface Point2D {
  x: number;
  y: number;
}

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function distanceToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Compute effective stroke segment width based on pen style, pressure, and velocity.
 */
export function computeSegmentWidth(
  baseWidth: number,
  penStyle: Stroke['penStyle'],
  prev: StrokePoint,
  curr: StrokePoint
): number {
  if (penStyle === 'ballpoint') return baseWidth;

  const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
  const dt = Math.max(1, curr.timestamp - prev.timestamp);
  const speed = dist / dt; // px/ms

  // Use pressure directly if stylus-like (non-default 0.5), else derive from speed
  const hasRealPressure = Math.abs(curr.pressure - 0.5) > 0.04;
  const velocityFactor = Math.max(0.45, Math.min(1.25, 1.15 - speed * 0.35));
  const factor = hasRealPressure ? 0.45 + curr.pressure * 0.95 : velocityFactor;

  if (penStyle === 'fountain') {
    return Math.max(0.6, baseWidth * factor);
  }
  if (penStyle === 'brush') {
    return Math.max(1.0, baseWidth * (0.35 + factor * 1.15));
  }
  // pencil
  return Math.max(0.8, baseWidth * (0.75 + factor * 0.35));
}

export function hitTestStroke(stroke: Stroke, point: Point2D, radius: number): boolean {
  const threshold = radius + stroke.width * 0.5;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return distance(point, pts[0]) <= threshold;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (distanceToSegment(point, pts[i], pts[i + 1]) <= threshold) {
      return true;
    }
  }
  return false;
}

/**
 * Partial erase: removes points inside the eraser radius and splits the remaining
 * points into separate sub-strokes with fresh IDs.
 */
export function eraseStrokePartially(
  stroke: Stroke,
  eraserPoint: Point2D,
  radius: number
): Stroke[] {
  const pts = stroke.points;
  if (pts.length === 0) return [];
  const effectiveRadius = radius + stroke.width * 0.3;

  // Quick check: if the eraser doesn't hit any point or segment, keep stroke intact
  if (!hitTestStroke(stroke, eraserPoint, radius)) {
    return [stroke];
  }

  // Subdivide long segments slightly so erasing the middle of a straight line works cleanly
  const sampled: StrokePoint[] = [];
  const stepSize = Math.max(4, effectiveRadius * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    if (i > 0) {
      const prev = pts[i - 1];
      const segLen = distance(prev, curr);
      if (segLen > stepSize * 1.5) {
        const steps = Math.ceil(segLen / stepSize);
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          sampled.push({
            x: prev.x + (curr.x - prev.x) * t,
            y: prev.y + (curr.y - prev.y) * t,
            pressure: prev.pressure + (curr.pressure - prev.pressure) * t,
            timestamp: prev.timestamp + (curr.timestamp - prev.timestamp) * t,
          });
        }
      }
    }
    sampled.push(curr);
  }

  const chunks: StrokePoint[][] = [];
  let current: StrokePoint[] = [];
  for (const pt of sampled) {
    if (distance(pt, eraserPoint) <= effectiveRadius) {
      if (current.length >= 2) {
        chunks.push(current);
      }
      current = [];
    } else {
      current.push(pt);
    }
  }
  if (current.length >= 2) {
    chunks.push(current);
  }

  if (chunks.length === 0) return [];
  return chunks.map((points) => ({
    ...stroke,
    id: createId('st'),
    points,
  }));
}

export function hitTestShape(shape: ShapeItem, point: Point2D, radius = 8): boolean {
  const minX = Math.min(shape.x1, shape.x2);
  const maxX = Math.max(shape.x1, shape.x2);
  const minY = Math.min(shape.y1, shape.y2);
  const maxY = Math.max(shape.y1, shape.y2);

  if (shape.type === 'line' || shape.type === 'arrow') {
    return (
      distanceToSegment(point, { x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }) <=
      radius + shape.strokeWidth
    );
  }

  if (shape.fillColor) {
    return (
      point.x >= minX - radius &&
      point.x <= maxX + radius &&
      point.y >= minY - radius &&
      point.y <= maxY + radius
    );
  }

  // Border hit test
  const t = radius + shape.strokeWidth;
  const onLeft = Math.abs(point.x - minX) <= t && point.y >= minY - t && point.y <= maxY + t;
  const onRight = Math.abs(point.x - maxX) <= t && point.y >= minY - t && point.y <= maxY + t;
  const onTop = Math.abs(point.y - minY) <= t && point.x >= minX - t && point.x <= maxX + t;
  const onBottom = Math.abs(point.y - maxY) <= t && point.x >= minX - t && point.x <= maxX + t;
  return onLeft || onRight || onTop || onBottom;
}

/**
 * Ray-casting algorithm for point-in-polygon (Lasso selection).
 */
export function isPointInPolygon(point: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getStrokeBounds(stroke: Stroke): RectBounds {
  if (stroke.points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = stroke.width * 0.6;
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(4, maxX - minX + pad * 2),
    height: Math.max(4, maxY - minY + pad * 2),
  };
}

export function getShapeBounds(shape: ShapeItem): RectBounds {
  const minX = Math.min(shape.x1, shape.x2);
  const minY = Math.min(shape.y1, shape.y2);
  const maxX = Math.max(shape.x1, shape.x2);
  const maxY = Math.max(shape.y1, shape.y2);
  const pad = shape.strokeWidth;
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(4, maxX - minX + pad * 2),
    height: Math.max(4, maxY - minY + pad * 2),
  };
}

export function unionBounds(rects: RectBounds[]): RectBounds | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.width > maxX) maxX = r.x + r.width;
    if (r.y + r.height > maxY) maxY = r.y + r.height;
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(4, maxX - minX),
    height: Math.max(4, maxY - minY),
  };
}

// ---------- Ruler Geometry & Edge Snapping ----------

export type RulerEdge = 'top' | 'bottom';

export interface RulerSnapResult {
  snapped: boolean;
  edge: RulerEdge | null;
  projectedPoint: Point2D;
}

function toRulerLocal(point: Point2D, ruler: RulerState): Point2D {
  const rad = (ruler.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - ruler.x;
  const dy = point.y - ruler.y;
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos,
  };
}

function fromRulerLocal(local: Point2D, ruler: RulerState): Point2D {
  const rad = (ruler.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: ruler.x + local.x * cos - local.y * sin,
    y: ruler.y + local.x * sin + local.y * cos,
  };
}

/**
 * Checks whether a point is within snapThreshold of the top or bottom edge
 * of the ruler (and within its length plus a small end margin).
 */
export function projectPointToRulerEdge(
  point: Point2D,
  ruler: RulerState,
  snapThreshold = 24
): RulerSnapResult {
  if (!ruler.visible) {
    return { snapped: false, edge: null, projectedPoint: point };
  }
  const local = toRulerLocal(point, ruler);
  const halfLen = ruler.length / 2;
  const halfH = ruler.height / 2;

  if (local.x < -halfLen - snapThreshold || local.x > halfLen + snapThreshold) {
    return { snapped: false, edge: null, projectedPoint: point };
  }

  const distTop = Math.abs(local.y + halfH);
  const distBottom = Math.abs(local.y - halfH);

  if (distTop <= snapThreshold && distTop <= distBottom) {
    const clampedX = Math.max(-halfLen, Math.min(halfLen, local.x));
    return {
      snapped: true,
      edge: 'top',
      projectedPoint: fromRulerLocal({ x: clampedX, y: -halfH }, ruler),
    };
  }
  if (distBottom <= snapThreshold) {
    const clampedX = Math.max(-halfLen, Math.min(halfLen, local.x));
    return {
      snapped: true,
      edge: 'bottom',
      projectedPoint: fromRulerLocal({ x: clampedX, y: halfH }, ruler),
    };
  }

  return { snapped: false, edge: null, projectedPoint: point };
}

/**
 * Locks a point straight onto the chosen ruler edge (used during active drawing
 * once the pointer snapped to an edge on pointerdown).
 */
export function constrainPointToRulerEdge(
  point: Point2D,
  ruler: RulerState,
  edge: RulerEdge
): Point2D {
  const local = toRulerLocal(point, ruler);
  const halfLen = ruler.length / 2;
  const halfH = ruler.height / 2;
  const clampedX = Math.max(-halfLen, Math.min(halfLen, local.x));
  const y = edge === 'top' ? -halfH : halfH;
  return fromRulerLocal({ x: clampedX, y }, ruler);
}

/**
 * Gently snaps ruler angle to multiples of 45° within ±2.5°.
 */
export function snapRulerAngle(angleDeg: number, threshold = 2.5): number {
  let normalized = ((angleDeg % 360) + 360) % 360;
  if (normalized > 180) normalized -= 360;

  const snapTargets = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const target of snapTargets) {
    if (Math.abs(normalized - target) <= threshold) {
      return target === -180 ? 180 : target;
    }
  }
  return Math.round(normalized * 2) / 2;
}

/**
 * Detects tap/dot strokes (single point or micro-jitter points under threshold)
 * so Canvas renders a crisp solid dot instead of a zero-length curve.
 */
export function isDotStroke(stroke: Stroke): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) return true;
  const origin = pts[0];
  const threshold = Math.max(1.5, stroke.width * 0.4);
  for (let i = 1; i < pts.length; i++) {
    if (distance(origin, pts[i]) >= threshold) {
      return false;
    }
  }
  return true;
}

/**
 * Checks whether a freehand stroke is long enough to snap into a straight line
 * when the user holds the pen still for 1.5s.
 */
export function canSnapToStraightLine(points: Point2D[], minLength = 18): boolean {
  if (points.length < 2) return false;
  const start = points[0];
  const end = points[points.length - 1];
  return distance(start, end) >= minLength;
}

/**
 * Snaps a straight line endpoint strictly horizontal or vertical when the angle
 * is within ±axisSnapDeg degrees of 0°, 90°, or 180°.
 */
export function snapStraightLineEnd(
  start: Point2D,
  end: Point2D,
  axisSnapDeg = 4
): Point2D {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.hypot(dx, dy) < 1) return end;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const absAngle = Math.abs(angleDeg);

  // Near horizontal (0° or ±180°)
  if (absAngle <= axisSnapDeg || Math.abs(absAngle - 180) <= axisSnapDeg) {
    return { x: end.x, y: start.y };
  }
  // Near vertical (±90°)
  if (Math.abs(absAngle - 90) <= axisSnapDeg) {
    return { x: start.x, y: end.y };
  }
  return end;
}

/**
 * Computes fading opacity [0..1] for a temporary laser/light pen stroke.
 * Stays fully visible while drawing (finishedAt === null) and fades out
 * linearly during the final fadeWindowMs before expiring at durationMs.
 */
export function computeLaserOpacity(
  finishedAt: number | null,
  now: number,
  durationMs: number,
  fadeWindowMs = 650
): number {
  if (finishedAt === null) return 1;
  const elapsed = now - finishedAt;
  if (elapsed >= durationMs) return 0;
  const safeFade = Math.min(fadeWindowMs, durationMs * 0.5);
  const fadeStart = durationMs - safeFade;
  if (elapsed <= fadeStart) return 1;
  return Math.max(0, 1 - (elapsed - fadeStart) / Math.max(1, safeFade));
}
