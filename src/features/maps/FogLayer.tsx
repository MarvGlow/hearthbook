import { useEffect, useRef } from 'react';
import type { MapFog } from '../../core/model/types';
import { drawFog } from './fogCanvas';

/** Resolution of the fog; edges stay soft enough when zoomed in, and redrawing stays quick. */
const FOG_SIDE = 1600;

interface Props {
  fog: MapFog;
  width: number;
  height: number;
  /** Players see solid fog, the game master looks through it. */
  solid: boolean;
}

export function FogLayer({ fog, width, height, solid }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(1, FOG_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawFog(ctx, fog, w, h);
  }, [fog, w, h]);

  return <canvas ref={ref} width={w} height={h} className={`map-stage__fog${solid ? ' map-stage__fog--solid' : ''}`} aria-hidden="true" />;
}
