import { describe, expect, it } from 'vitest';
import { clampView, fitView, toContent, toFrame, zoomAt } from './viewport';

const content = { width: 2000, height: 1000 };
const frame = { width: 516, height: 516 };

describe('viewport (KA6)', () => {
  it('fits the whole content, centered', () => {
    expect(fitView(content, frame)).toEqual({ scale: 0.25, x: 8, y: 133 });
  });

  it('keeps the point under the pointer while zooming', () => {
    const start = zoomAt(fitView(content, frame), { x: 258, y: 258 }, 6, content, frame);
    const at = { x: 200, y: 300 };
    const before = toContent(start, at);
    const after = toFrame(zoomAt(start, at, 1.3, content, frame), before);
    expect(after.x).toBeCloseTo(at.x);
    expect(after.y).toBeCloseTo(at.y);
  });

  it('never gets smaller than the whole content and cannot be pushed out of the frame', () => {
    expect(zoomAt(fitView(content, frame), { x: 0, y: 0 }, 0.1, content, frame)).toEqual(fitView(content, frame));
    expect(clampView({ scale: 1, x: 9999, y: -9999 }, content, frame)).toEqual({ scale: 1, x: 8, y: -492 });
  });
});
