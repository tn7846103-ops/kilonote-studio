import { describe, expect, it } from 'vitest';
import { RulerState, Stroke } from '../types/models';
import {
  canSnapToStraightLine,
  computeLaserOpacity,
  constrainPointToRulerEdge,
  eraseStrokePartially,
  hitTestStroke,
  isDotStroke,
  isPointInPolygon,
  projectPointToRulerEdge,
  snapRulerAngle,
  snapStraightLineEnd,
} from './geometry';

describe('Ruler geometry & edge snapping', () => {
  const baseRuler: RulerState = {
    visible: true,
    x: 400,
    y: 300,
    angle: 0,
    length: 400,
    height: 60,
  };

  it('snaps to top edge at 0°', () => {
    const res = projectPointToRulerEdge({ x: 350, y: 262 }, baseRuler, 20);
    expect(res.snapped).toBe(true);
    expect(res.edge).toBe('top');
    expect(res.projectedPoint.x).toBeCloseTo(350, 3);
    expect(res.projectedPoint.y).toBeCloseTo(270, 3);
  });

  it('snaps to bottom edge at 0°', () => {
    const res = projectPointToRulerEdge({ x: 420, y: 342 }, baseRuler, 20);
    expect(res.snapped).toBe(true);
    expect(res.edge).toBe('bottom');
    expect(res.projectedPoint.x).toBeCloseTo(420, 3);
    expect(res.projectedPoint.y).toBeCloseTo(330, 3);
  });

  it('does not snap when far away or outside ruler length', () => {
    expect(projectPointToRulerEdge({ x: 400, y: 200 }, baseRuler, 20).snapped).toBe(false);
    expect(projectPointToRulerEdge({ x: 700, y: 270 }, baseRuler, 20).snapped).toBe(false);
    expect(
      projectPointToRulerEdge({ x: 400, y: 270 }, { ...baseRuler, visible: false }, 20).snapped
    ).toBe(false);
  });

  it('snaps and constrains accurately at 90°', () => {
    const verticalRuler: RulerState = { ...baseRuler, angle: 90 };
    // At 90°, local -y (top edge) is +x world direction: x = 400 + 30 = 430
    const res = projectPointToRulerEdge({ x: 438, y: 320 }, verticalRuler, 20);
    expect(res.snapped).toBe(true);
    expect(res.edge).toBe('top');
    expect(res.projectedPoint.x).toBeCloseTo(430, 2);
    expect(res.projectedPoint.y).toBeCloseTo(320, 2);

    const constrained = constrainPointToRulerEdge({ x: 520, y: 380 }, verticalRuler, 'top');
    expect(constrained.x).toBeCloseTo(430, 2);
    expect(constrained.y).toBeCloseTo(380, 2);
  });

  it('snaps and constrains accurately at 45°', () => {
    const diagRuler: RulerState = { ...baseRuler, angle: 45 };
    const p1 = constrainPointToRulerEdge({ x: 400, y: 300 }, diagRuler, 'bottom');
    const p2 = constrainPointToRulerEdge({ x: 500, y: 400 }, diagRuler, 'bottom');
    // Line along bottom edge must have slope 1 (dx === dy)
    expect(p2.x - p1.x).toBeCloseTo(p2.y - p1.y, 2);
  });

  it('snaps ruler angles to multiples of 45° within threshold', () => {
    expect(snapRulerAngle(1.5)).toBe(0);
    expect(snapRulerAngle(-2)).toBe(0);
    expect(snapRulerAngle(43.8)).toBe(45);
    expect(snapRulerAngle(91.2)).toBe(90);
    expect(snapRulerAngle(-134)).toBe(-135);
    expect(snapRulerAngle(179)).toBe(180);
    expect(snapRulerAngle(23.4)).toBe(23.5);
  });
});

describe('Partial eraser stroke splitting', () => {
  it('splits a horizontal stroke cleanly into two sub-strokes', () => {
    const stroke: Stroke = {
      id: 'st_orig',
      tool: 'pen',
      penStyle: 'ballpoint',
      color: '#000000',
      width: 2,
      opacity: 1,
      createdAt: 0,
      points: [
        { x: 0, y: 100, pressure: 0.5, timestamp: 0 },
        { x: 50, y: 100, pressure: 0.5, timestamp: 10 },
        { x: 100, y: 100, pressure: 0.5, timestamp: 20 },
        { x: 150, y: 100, pressure: 0.5, timestamp: 30 },
        { x: 200, y: 100, pressure: 0.5, timestamp: 40 },
      ],
    };

    const result = eraseStrokePartially(stroke, { x: 100, y: 100 }, 15);
    expect(result.length).toBe(2);
    expect(result[0].id).not.toBe(stroke.id);
    expect(result[1].id).not.toBe(stroke.id);
    expect(result[0].id).not.toBe(result[1].id);
    expect(result[0].points[result[0].points.length - 1].x).toBeLessThan(85);
    expect(result[1].points[0].x).toBeGreaterThan(115);
  });

  it('keeps untouched stroke unchanged', () => {
    const stroke: Stroke = {
      id: 'st_keep',
      tool: 'pen',
      penStyle: 'ballpoint',
      color: '#000000',
      width: 2,
      opacity: 1,
      createdAt: 0,
      points: [
        { x: 0, y: 0, pressure: 0.5, timestamp: 0 },
        { x: 50, y: 0, pressure: 0.5, timestamp: 10 },
      ],
    };
    const result = eraseStrokePartially(stroke, { x: 300, y: 300 }, 10);
    expect(result.length).toBe(1);
    expect(result[0]).toBe(stroke);
  });
});

describe('Lasso polygon hit testing', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];

  it('detects inside and outside points correctly', () => {
    expect(isPointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(isPointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
    expect(isPointInPolygon({ x: -5, y: 20 }, square)).toBe(false);
    expect(isPointInPolygon({ x: 10, y: 10 }, [{ x: 0, y: 0 }, { x: 10, y: 10 }])).toBe(false);
  });
});

describe('Dot stroke detection and hit testing', () => {
  const baseStroke: Omit<Stroke, 'id' | 'points'> = {
    tool: 'pen',
    penStyle: 'fountain',
    color: '#1F2421',
    width: 3,
    opacity: 1,
    createdAt: 0,
  };

  it('recognizes a single-point tap as a dot', () => {
    const dot: Stroke = {
      ...baseStroke,
      id: 'dot_1',
      points: [{ x: 120, y: 200, pressure: 0.6, timestamp: 10 }],
    };
    expect(isDotStroke(dot)).toBe(true);
    expect(hitTestStroke(dot, { x: 123, y: 201 }, 10)).toBe(true);
    expect(hitTestStroke(dot, { x: 150, y: 200 }, 10)).toBe(false);
  });

  it('recognizes micro-jitter stylus taps as dots', () => {
    const jitterDot: Stroke = {
      ...baseStroke,
      id: 'dot_2',
      points: [
        { x: 100, y: 100, pressure: 0.4, timestamp: 0 },
        { x: 100.5, y: 100.4, pressure: 0.5, timestamp: 8 },
        { x: 100.2, y: 100.8, pressure: 0.45, timestamp: 16 },
      ],
    };
    expect(isDotStroke(jitterDot)).toBe(true);
  });

  it('does not treat a normal stroke as a dot', () => {
    const line: Stroke = {
      ...baseStroke,
      id: 'line_1',
      points: [
        { x: 10, y: 10, pressure: 0.5, timestamp: 0 },
        { x: 25, y: 12, pressure: 0.5, timestamp: 12 },
      ],
    };
    expect(isDotStroke(line)).toBe(false);
  });
});

describe('Hold-to-straight-line helpers', () => {
  it('only enables snapping for strokes long enough (>= 18px)', () => {
    expect(canSnapToStraightLine([{ x: 0, y: 0 }], 18)).toBe(false);
    expect(
      canSnapToStraightLine(
        [
          { x: 10, y: 10 },
          { x: 20, y: 15 },
        ],
        18
      )
    ).toBe(false);
    expect(
      canSnapToStraightLine(
        [
          { x: 10, y: 10 },
          { x: 40, y: 10 },
        ],
        18
      )
    ).toBe(true);
  });

  it('snaps near-horizontal and near-vertical ends while preserving diagonals', () => {
    // Near horizontal (~2.3°)
    expect(snapStraightLineEnd({ x: 0, y: 50 }, { x: 100, y: 54 }, 4)).toEqual({
      x: 100,
      y: 50,
    });
    // Near vertical (~87.7°)
    expect(snapStraightLineEnd({ x: 50, y: 0 }, { x: 54, y: 100 }, 4)).toEqual({
      x: 50,
      y: 100,
    });
    // Diagonal (~30°) stays unchanged
    const diag = { x: 86.6, y: 50 };
    expect(snapStraightLineEnd({ x: 0, y: 0 }, diag, 4)).toEqual(diag);
  });
});

describe('Laser stroke fade opacity', () => {
  it('stays fully opaque while drawing and before fade window', () => {
    expect(computeLaserOpacity(null, 5000, 4000)).toBe(1);
    expect(computeLaserOpacity(1000, 2000, 2000)).toBe(1); // 2s duration, elapsed 1s
    expect(computeLaserOpacity(1000, 14000, 15000)).toBe(1); // 15s duration, elapsed 13s
  });

  it('fades smoothly near the end and disappears after duration', () => {
    // 4s duration, default 650ms fade starts at 3350ms elapsed
    const midFade = computeLaserOpacity(1000, 1000 + 3675, 4000, 650);
    expect(midFade).toBeGreaterThan(0.4);
    expect(midFade).toBeLessThan(0.6);
    expect(computeLaserOpacity(1000, 1000 + 4000, 4000)).toBe(0);
    expect(computeLaserOpacity(1000, 1000 + 5000, 4000)).toBe(0);
  });
});
