/** Zoom and pan of a large picture in a frame (KA6). Screen = content × scale + offset. */
export interface Size {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface View extends Point {
  scale: number;
}

const PADDING = 8;
/** At most 8 screen pixels per content pixel, but small pictures may always grow to 4 × "fit". */
const MAX_SCALE = 8;

export function fitView(content: Size, frame: Size): View {
  if (frame.width <= 0 || frame.height <= 0) return { x: 0, y: 0, scale: 1 };
  const scale = Math.max(
    0.001,
    Math.min((frame.width - 2 * PADDING) / content.width, (frame.height - 2 * PADDING) / content.height),
  );
  return { scale, x: (frame.width - content.width * scale) / 2, y: (frame.height - content.height * scale) / 2 };
}

/** Never smaller than "fit"; a picture smaller than the frame is centered, a larger one cannot leave it. */
export function clampView(view: View, content: Size, frame: Size): View {
  const fit = fitView(content, frame);
  const scale = Math.max(fit.scale, Math.min(Math.max(MAX_SCALE, fit.scale * 4), view.scale));
  const axis = (offset: number, size: number, room: number) => {
    const length = size * scale;
    if (length <= room - 2 * PADDING) return (room - length) / 2;
    return Math.min(PADDING, Math.max(room - length - PADDING, offset));
  };
  return { scale, x: axis(view.x, content.width, frame.width), y: axis(view.y, content.height, frame.height) };
}

/** Zooms so that the content under `at` (a point of the frame) stays where it is. */
export function zoomAt(view: View, at: Point, factor: number, content: Size, frame: Size): View {
  const fit = fitView(content, frame);
  const scale = Math.max(fit.scale, Math.min(Math.max(MAX_SCALE, fit.scale * 4), view.scale * factor));
  const ratio = scale / view.scale;
  return clampView({ scale, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio }, content, frame);
}

export const toContent = (view: View, at: Point): Point => ({ x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale });
export const toFrame = (view: View, at: Point): Point => ({ x: at.x * view.scale + view.x, y: at.y * view.scale + view.y });
