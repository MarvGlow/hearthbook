import type { FogStroke, MapFog } from '../../core/model/types';

/** Color of covered areas; the same on screen and in player packages. */
export const FOG_COLOR = '#0b0c10';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function drawStroke(ctx: Context, stroke: FogStroke, width: number, height: number): void {
  ctx.globalCompositeOperation = stroke.cover ? 'source-over' : 'destination-out';
  if (stroke.kind === 'rect') {
    ctx.fillRect(stroke.x * width, stroke.y * height, stroke.w * width, stroke.h * height);
    return;
  }
  const { points } = stroke;
  ctx.lineWidth = stroke.radius * width * 2;
  ctx.beginPath();
  ctx.moveTo((points[0] ?? 0) * width, (points[1] ?? 0) * height);
  // A single point becomes a dot through the round line caps.
  if (points.length === 2) ctx.lineTo((points[0] ?? 0) * width, (points[1] ?? 0) * height);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo((points[i] ?? 0) * width, (points[i + 1] ?? 0) * height);
  ctx.stroke();
}

/** KA5: draws the fog into an empty canvas of its own (uncovering erases). */
export function drawFog(ctx: Context, fog: MapFog, width: number, height: number): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = FOG_COLOR;
  ctx.strokeStyle = FOG_COLOR;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (fog.covered) ctx.fillRect(0, 0, width, height);
  for (const stroke of fog.strokes) drawStroke(ctx, stroke, width, height);
  ctx.restore();
}
