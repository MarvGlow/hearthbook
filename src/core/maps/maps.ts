/** Stage 7: pure logic of maps – fog, cutting out, versions for players. No database, no canvas. */
import { newId, nowIso } from '../model/ids';
import type { CampaignMap, FogStroke, Id, MapFog, MapLayer, MapPin, MediaRef } from '../model/types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const round = (n: number) => Math.round(n * 10_000) / 10_000;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Rectangle between two corners, kept inside the map. */
export function rectBetween(a: { x: number; y: number }, b: { x: number; y: number }): Rect {
  const x = clamp01(Math.min(a.x, b.x));
  const y = clamp01(Math.min(a.y, b.y));
  return {
    x: round(x),
    y: round(y),
    w: round(clamp01(Math.max(a.x, b.x)) - x),
    h: round(clamp01(Math.max(a.y, b.y)) - y),
  };
}

export const roundPoint = (p: { x: number; y: number }): [number, number] => [round(p.x), round(p.y)];

/** KA5: adds a stroke; uncovering a map without fog changes nothing. */
export function addStroke(fog: MapFog | undefined, stroke: FogStroke): MapFog | undefined {
  if (!fog && !stroke.cover) return undefined;
  return { covered: fog?.covered ?? false, strokes: [...(fog?.strokes ?? []), stroke] };
}

function strokeContains(stroke: FogStroke, x: number, y: number, aspect: number): boolean {
  if (stroke.kind === 'rect') return x >= stroke.x && x <= stroke.x + stroke.w && y >= stroke.y && y <= stroke.y + stroke.h;
  // Distances in shares of the width; `aspect` is height / width.
  const { points, radius } = stroke;
  const px = x;
  const py = y * aspect;
  for (let i = 0; i < points.length; i += 2) {
    const ax = points[i] ?? 0;
    const ay = (points[i + 1] ?? 0) * aspect;
    const bx = points[i + 2] ?? ax;
    const by = i + 3 < points.length ? (points[i + 3] ?? 0) * aspect : ay;
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length === 0 ? 0 : clamp01(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length);
    if (Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))) <= radius) return true;
  }
  return false;
}

/** Whether a point lies under the fog: the newest stroke over it decides. */
export function isCovered(map: Pick<CampaignMap, 'fog' | 'width' | 'height'>, x: number, y: number): boolean {
  if (!map.fog) return false;
  for (let i = map.fog.strokes.length - 1; i >= 0; i--) {
    const stroke = map.fog.strokes[i];
    if (stroke && strokeContains(stroke, x, y, map.height / map.width)) return stroke.cover;
  }
  return map.fog.covered;
}

export interface NewMapInput {
  name: string;
  image: MediaRef;
  width: number;
  height: number;
  source?: CampaignMap['source'];
  parentId?: Id;
}

/** A new map: the image (also for players) and above it an empty layer for the game master. */
export function buildMap(input: NewMapInput, layerNames: { base: string; gm: string }): CampaignMap {
  const now = nowIso();
  return {
    id: newId(),
    name: input.name.trim(),
    width: input.width,
    height: input.height,
    layers: [
      { id: newId(), name: layerNames.base, image: input.image, visible: true, forPlayers: true },
      { id: newId(), name: layerNames.gm, visible: true, forPlayers: false },
    ],
    pins: [],
    ...(input.source ? { source: input.source } : {}),
    ...(input.parentId ? { parentId: input.parentId } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

/** KA2: a part of a map as its own map. `images` holds the cut image of each layer. */
export function cutOut(
  map: CampaignMap,
  rect: Rect,
  name: string,
  size: { width: number; height: number },
  images: ReadonlyMap<Id, MediaRef>,
): CampaignMap {
  const now = nowIso();
  const layerIds = new Map(map.layers.map((l) => [l.id, newId()]));
  const x = (value: number) => round((value - rect.x) / rect.w);
  const y = (value: number) => round((value - rect.y) / rect.h);
  const inside = (pin: MapPin) => pin.x >= rect.x && pin.x <= rect.x + rect.w && pin.y >= rect.y && pin.y <= rect.y + rect.h;
  const cutStroke = (s: FogStroke): FogStroke =>
    s.kind === 'rect'
      ? { ...s, x: x(s.x), y: y(s.y), w: round(s.w / rect.w), h: round(s.h / rect.h) }
      : { ...s, radius: round(s.radius / rect.w), points: s.points.map((p, i) => (i % 2 === 0 ? x(p) : y(p))) };
  return {
    id: newId(),
    name: name.trim(),
    ...size,
    layers: map.layers.map((l): MapLayer => {
      const { image: _image, ...rest } = l;
      const image = images.get(l.id);
      return { ...rest, id: layerIds.get(l.id) as Id, ...(image ? { image } : {}) };
    }),
    pins: map.pins
      .filter(inside)
      .map((pin) => ({ ...pin, id: newId(), x: x(pin.x), y: y(pin.y), layerId: layerIds.get(pin.layerId) ?? pin.layerId })),
    ...(map.fog ? { fog: { covered: map.fog.covered, strokes: map.fog.strokes.map(cutStroke) } } : {}),
    parentId: map.id,
    createdAt: now,
    updatedAt: now,
  };
}

/** Layers of the players' version that have an image; without one there is nothing to hand out. */
export const playerImageLayers = (map: CampaignMap): (MapLayer & { image: MediaRef })[] =>
  map.layers.filter((l): l is MapLayer & { image: MediaRef } => l.forPlayers && l.image !== undefined);

/** Pins the players may see: on their layers and not under the fog. */
export function playerPins(map: CampaignMap): MapPin[] {
  const layers = new Set(map.layers.filter((l) => l.forPlayers).map((l) => l.id));
  return map.pins.filter((pin) => layers.has(pin.layerId) && !isCovered(map, pin.x, pin.y));
}

/**
 * X5: the map as it goes into a player package. Its image is one flat picture in which covered areas are
 * painted over, so nothing hidden can be found in the file. Pins to entries left out keep only their name.
 */
export function toPlayerMap(
  map: CampaignMap,
  image: MediaRef,
  entryIds: ReadonlyMap<Id, Id>,
  nameOf: (id: Id) => string | undefined,
): CampaignMap {
  const layerId = newId();
  const now = nowIso();
  return {
    id: map.id,
    name: map.name,
    width: map.width,
    height: map.height,
    layers: [{ id: layerId, name: map.name, image, visible: true, forPlayers: true }],
    pins: playerPins(map).map((pin) => {
      const entryId = pin.entryId ? entryIds.get(pin.entryId) : undefined;
      const label = pin.label ?? (pin.entryId && !entryId ? nameOf(pin.entryId) : undefined);
      return { id: newId(), x: pin.x, y: pin.y, layerId, ...(entryId ? { entryId } : {}), ...(label ? { label } : {}) };
    }),
    createdAt: now,
    updatedAt: now,
  };
}

/** Rewrites the entries behind the pins (imports with new ids). */
export function remapMaps(maps: CampaignMap[], entryIds: ReadonlyMap<Id, Id>): CampaignMap[] {
  return maps.map((map) => ({
    ...map,
    pins: map.pins.map((pin) => (pin.entryId ? { ...pin, entryId: entryIds.get(pin.entryId) ?? pin.entryId } : pin)),
  }));
}

/** After an entry was deleted its pins stay, with its last name as text. */
export function unlinkPins(maps: CampaignMap[], entryId: Id, name: string): CampaignMap[] {
  return maps.map((map) =>
    map.pins.some((p) => p.entryId === entryId)
      ? {
          ...map,
          pins: map.pins.map((pin) => {
            if (pin.entryId !== entryId) return pin;
            const { entryId: _gone, ...rest } = pin;
            return { ...rest, label: pin.label ?? name };
          }),
        }
      : map,
  );
}

export const mapMedia = (maps: CampaignMap[]): MediaRef[] => maps.flatMap((m) => m.layers.flatMap((l) => (l.image ? [l.image] : [])));

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isShare = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Maps from a file: hand-edited ones only lose what is not usable. */
export function normalizeMaps(value: unknown): CampaignMap[] {
  if (!Array.isArray(value)) return [];
  const now = nowIso();
  return (value as Partial<CampaignMap>[])
    .filter((m) => isObject(m) && typeof m.id === 'string' && Array.isArray(m.layers) && m.layers.length > 0)
    .map((m): CampaignMap => {
      const layers = (m.layers ?? []).map((l) => ({ ...l, id: l.id ?? newId(), name: l.name ?? '', visible: l.visible !== false, forPlayers: l.forPlayers === true }));
      const layerIds = new Set(layers.map((l) => l.id));
      const { fog, ...rest } = m;
      return {
        ...rest,
        id: m.id as Id,
        name: m.name || '?',
        width: m.width && m.width > 0 ? m.width : 1000,
        height: m.height && m.height > 0 ? m.height : 1000,
        layers,
        pins: (Array.isArray(m.pins) ? m.pins : [])
          .filter((p) => isObject(p) && isShare(p.x) && isShare(p.y))
          .map((p) => ({ ...p, id: p.id ?? newId(), layerId: layerIds.has(p.layerId) ? p.layerId : (layers[0]?.id as Id) })),
        ...(isObject(fog) ? { fog: { covered: fog.covered === true, strokes: Array.isArray(fog.strokes) ? fog.strokes : [] } } : {}),
        createdAt: m.createdAt ?? now,
        updatedAt: m.updatedAt ?? now,
      };
    });
}
