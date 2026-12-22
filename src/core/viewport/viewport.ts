/** Zoom and pan of a large picture in a frame (KA6). Screen = content × scale + offset. */
export interface Size {
  width: number;
  height: number;
}
/** What is shown. Pictures only need a size; a board also has an origin and free space around it. */
export interface Content extends Size {
  /** Upper left corner in content coordinates. Missing: 0. */
  x?: number;
  y?: number;
  /** Space around the content that can be moved and zoomed into, but does not count for "fit". */
  room?: number;
  /** "Fit" never enlarges beyond this scale. */
  maxFit?: number;
  maxScale?: number;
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

const scaleToFit = (width: number, height: number, frame: Size) =>
  Math.max(0.001, Math.min((frame.width - 2 * PADDING) / width, (frame.height - 2 * PADDING) / height));

export function fitView(content: Content, frame: Size): View {
  if (frame.width <= 0 || frame.height <= 0) return { x: 0, y: 0, scale: 1 };
  const { width, height, x = 0, y = 0, maxFit = Infinity } = content;
  const scale = Math.min(maxFit, scaleToFit(width, height, frame));
  return { scale, x: (frame.width - width * scale) / 2 - x * scale, y: (frame.height - height * scale) / 2 - y * scale };
}

function limitScale(scale: number, content: Content, frame: Size): number {
  const fit = fitView(content, frame).scale;
  const { width, height, room = 0, maxScale } = content;
  const min = room > 0 ? Math.min(fit, scaleToFit(width + 2 * room, height + 2 * room, frame)) : fit;
  return Math.max(min, Math.min(maxScale ?? Math.max(MAX_SCALE, fit * 4), scale));
}

/** Never smaller than "fit" (with its room); content smaller than the frame is centered, larger content cannot leave it. */
export function clampView(view: View, content: Content, frame: Size): View {
  // Not measured yet: there is nothing to keep it inside of.
  if (frame.width <= 0 || frame.height <= 0) return view;
  const scale = limitScale(view.scale, content, frame);
  const { room = 0 } = content;
  const axis = (offset: number, origin: number, size: number, available: number) => {
    const length = (size + 2 * room) * scale;
    const before = (origin - room) * scale;
    if (length <= available - 2 * PADDING) return (available - length) / 2 - before;
    return Math.min(PADDING, Math.max(available - length - PADDING, offset + before)) - before;
  };
  return {
    scale,
    x: axis(view.x, content.x ?? 0, content.width, frame.width),
    y: axis(view.y, content.y ?? 0, content.height, frame.height),
  };
}

/** Zooms so that the content under `at` (a point of the frame) stays where it is. */
export function zoomAt(view: View, at: Point, factor: number, content: Content, frame: Size): View {
  const scale = limitScale(view.scale * factor, content, frame);
  const ratio = scale / view.scale;
  return clampView({ scale, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio }, content, frame);
}

export const toContent = (view: View, at: Point): Point => ({ x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale });
export const toFrame = (view: View, at: Point): Point => ({ x: at.x * view.scale + view.x, y: at.y * view.scale + view.y });
