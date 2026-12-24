import { describe, expect, it } from 'vitest';
import { StrokePoint } from '../types/models';
import { buildRibbonOutline, computeCalligraphicRadii } from './inkEngine';

function makeLine(
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  steps = 12,
  pressure = 0.5,
  dtMs = 16
): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push({
      x: x0 + dx * i,
      y: y0 + dy * i,
      pressure,
      timestamp: i * dtMs,
    });
  }
  return pts;
}

describe('Calligraphic fountain pen ink engine', () => {
  it('makes up-right hairline strokes noticeably thinner than downward strokes', () => {
    // Up-right along -38° nib angle: dx = cos(-38°)*10, dy = sin(-38°)*10
    const rad = (-38 * Math.PI) / 180;
    const upStroke = makeLine(100, 200, Math.cos(rad) * 10, Math.sin(rad) * 10, 12, 0.5, 20);
    // Down-right perpendicular +52°: thick downstroke
    const downRad = (52 * Math.PI) / 180;
    const downStroke = makeLine(100, 100, Math.cos(downRad) * 10, Math.sin(downRad) * 10, 12, 0.5, 20);

    const upRadii = computeCalligraphicRadii(upStroke, 4, 'fountain');
    const downRadii = computeCalligraphicRadii(downStroke, 4, 'fountain');

    const upMid = upRadii[Math.floor(upRadii.length / 2)];
    const downMid = downRadii[Math.floor(downRadii.length / 2)];

    expect(downMid / upMid).toBeGreaterThanOrEqual(2.0);
  });

  it('produces thicker strokes under higher stylus pressure', () => {
    const light = makeLine(50, 50, 0, 10, 12, 0.15, 20);
    const heavy = makeLine(50, 50, 0, 10, 12, 0.9, 20);

    const lightRadii = computeCalligraphicRadii(light, 4, 'fountain');
    const heavyRadii = computeCalligraphicRadii(heavy, 4, 'fountain');

    const mid = Math.floor(lightRadii.length / 2);
    expect(heavyRadii[mid]).toBeGreaterThan(lightRadii[mid] * 1.25);
  });

  it('tapers the end of a long stroke thinner than its body', () => {
    const downStroke = makeLine(100, 0, 0, 12, 16, 0.5, 20);
    const radii = computeCalligraphicRadii(downStroke, 5, 'fountain');
    const mid = radii[Math.floor(radii.length / 2)];
    const end = radii[radii.length - 1];
    expect(end).toBeLessThan(mid);
  });

  it('builds a valid closed polygon outline for curved and 2-point strokes', () => {
    const curve: StrokePoint[] = [];
    for (let i = 0; i <= 15; i++) {
      curve.push({
        x: i * 8,
        y: 100 + Math.sin(i * 0.5) * 30,
        pressure: 0.4 + (i % 5) * 0.1,
        timestamp: i * 16,
      });
    }
    const outline = buildRibbonOutline(curve, 4, 'fountain');
    expect(outline.length).toBeGreaterThan(curve.length * 2);
    for (const p of outline) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }

    const twoPts = buildRibbonOutline(
      [
        { x: 10, y: 10, pressure: 0.5, timestamp: 0 },
        { x: 60, y: 40, pressure: 0.5, timestamp: 20 },
      ],
      3,
      'fountain'
    );
    expect(twoPts.length).toBeGreaterThanOrEqual(8);
  });
});
