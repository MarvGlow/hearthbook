import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clampView, fitView, toContent, zoomAt, type Point, type Size, type View } from './viewport';

/** Drawing with one pointer (fog, cutting out). Points are in content coordinates. */
export interface StrokeHandlers {
  start: (at: Point) => void;
  move: (at: Point) => void;
  end: () => void;
  /** A second finger came down: the stroke was meant as zoom. */
  cancel: () => void;
}

interface Options {
  /** With handlers one pointer draws; two fingers, the wheel and the middle mouse button still move the content. */
  stroke?: StrokeHandlers;
  /** A tap or click that did not move, not on a button. */
  onTap?: (at: Point) => void;
}

const TAP_DISTANCE = 6;
const KEY_STEP = 60;
export const ZOOM_STEP = 1.4;

type Gesture = 'none' | 'undecided' | 'pan' | 'stroke' | 'pinch';

/** KA6: zoom and pan with mouse, touch, pen and keyboard. Reused by every zoomable surface. */
export function usePanZoom(content: Size, { stroke, onTap }: Options) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState<Size>({ width: 0, height: 0 });
  /** null: the whole content fits the frame, also after the frame changed its size. */
  const [stored, setStored] = useState<View | null>(null);
  const pointers = useRef(new Map<number, Point & { type: string }>());
  const gesture = useRef<Gesture>('none');
  const start = useRef<Point>({ x: 0, y: 0 });
  const { width, height } = content;
  const view = stored ? clampView(stored, content, frame) : fitView(content, frame);

  const change = useCallback(
    (update: (view: View, content: Size, frame: Size) => View) =>
      setStored((current) => {
        const size = { width, height };
        return update(current ? clampView(current, size, frame) : fitView(size, frame), size, frame);
      }),
    [width, height, frame],
  );

  useEffect(() => {
    if (!element) return;
    const measure = () => setFrame({ width: element.clientWidth, height: element.clientHeight });
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  // React's wheel listener is passive, so the page would scroll along.
  useEffect(() => {
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const at = { x: event.clientX - box.left, y: event.clientY - box.top };
      const lines = event.deltaMode === 1 ? 30 : 1;
      // Pinching on a touchpad arrives as ctrl + wheel with small steps.
      const factor = Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.0015));
      change((v, c, f) => zoomAt(v, at, factor, c, f));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [element, change]);

  function pointIn(event: PointerEvent): Point {
    const box = element?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  }

  function capture(id: number) {
    try {
      element?.setPointerCapture(id);
    } catch {
      // The pointer is already gone.
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1) return;
    const known = [...pointers.current.values()];
    // The hand resting on the screen while the pen draws.
    if (event.pointerType === 'touch' && known.some((p) => p.type === 'pen')) return;
    if (known.length >= 2) return;
    const at = pointIn(event);
    pointers.current.set(event.pointerId, { ...at, type: event.pointerType });
    if (known.length === 1) {
      if (gesture.current === 'stroke') stroke?.cancel();
      gesture.current = 'pinch';
      for (const id of pointers.current.keys()) capture(id);
      return;
    }
    start.current = at;
    if (event.button === 1) {
      event.preventDefault();
      gesture.current = 'pan';
      capture(event.pointerId);
    } else if (stroke) {
      gesture.current = 'stroke';
      capture(event.pointerId);
      stroke.start(toContent(view, at));
    } else {
      gesture.current = 'undecided';
    }
  }

  function onPointerMove(event: PointerEvent) {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const at = pointIn(event);
    pointers.current.set(event.pointerId, { ...at, type: before.type });
    if (gesture.current === 'pinch') {
      const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) return;
      const oldDistance = Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      const factor = Math.max(1, Math.hypot(at.x - other.x, at.y - other.y)) / oldDistance;
      const center = { x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 };
      const dx = (at.x - before.x) / 2;
      const dy = (at.y - before.y) / 2;
      change((v, c, f) => zoomAt({ ...v, x: v.x + dx, y: v.y + dy }, center, factor, c, f));
    } else if (gesture.current === 'stroke') {
      stroke?.move(toContent(view, at));
    } else if (gesture.current === 'pan') {
      change((v, c, f) => clampView({ ...v, x: v.x + at.x - before.x, y: v.y + at.y - before.y }, c, f));
    } else if (Math.hypot(at.x - start.current.x, at.y - start.current.y) > TAP_DISTANCE) {
      gesture.current = 'pan';
      capture(event.pointerId);
      const from = start.current;
      change((v, c, f) => clampView({ ...v, x: v.x + at.x - from.x, y: v.y + at.y - from.y }, c, f));
    }
  }

  function finish(event: PointerEvent, cancelled: boolean) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (gesture.current === 'pinch') {
      // The finger left on the screen keeps moving the content.
      gesture.current = pointers.current.size > 0 ? 'pan' : 'none';
      return;
    }
    if (gesture.current === 'stroke') {
      if (cancelled) stroke?.cancel();
      else stroke?.end();
    } else if (gesture.current === 'undecided' && !cancelled && !(event.target as Element).closest('button')) {
      onTap?.(toContent(view, pointIn(event)));
    }
    gesture.current = 'none';
  }

  const center = { x: frame.width / 2, y: frame.height / 2 };
  const zoomBy = (factor: number) => change((v, c, f) => zoomAt(v, center, factor, c, f));
  const panBy = (dx: number, dy: number) => change((v, c, f) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, c, f));
  const fit = () => setStored(null);

  function onKeyDown(event: KeyboardEvent) {
    // Buttons inside the frame (pins) have their own keys.
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => panBy(KEY_STEP, 0),
      ArrowRight: () => panBy(-KEY_STEP, 0),
      ArrowUp: () => panBy(0, KEY_STEP),
      ArrowDown: () => panBy(0, -KEY_STEP),
      '+': () => zoomBy(ZOOM_STEP),
      '-': () => zoomBy(1 / ZOOM_STEP),
      '0': fit,
      Enter: () => onTap?.(toContent(view, center)),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  return {
    setElement,
    frame,
    view,
    zoomBy,
    fit,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (event: PointerEvent) => finish(event, false),
      onPointerCancel: (event: PointerEvent) => finish(event, true),
      onKeyDown,
    },
  };
}
