import { describe, expect, it } from 'vitest';
import type { CampaignMap } from '../model/types';
import { addStroke, buildMap, cutOut, isCovered, normalizeMaps, playerPins, rectBetween, toPlayerMap, unlinkPins } from './maps';

const image = { path: 'medien/karten/hafen.png', kind: 'map' as const, width: 2000, height: 1000 };

function harbor(): CampaignMap {
  const map = buildMap({ name: 'Hafen', image, width: 2000, height: 1000 }, { base: 'Karte', gm: 'Meister' });
  const [base, gm] = map.layers;
  map.pins = [
    { id: 'p1', x: 0.25, y: 0.5, layerId: base!.id, entryId: 'inn' },
    { id: 'p2', x: 0.3, y: 0.5, layerId: gm!.id, entryId: 'smuggler' },
    { id: 'p3', x: 0.9, y: 0.9, layerId: base!.id, entryId: 'smuggler' },
  ];
  return map;
}

describe('fog (KA5)', () => {
  it('lets the newest stroke decide', () => {
    let fog = addStroke({ covered: true, strokes: [] }, { kind: 'rect', cover: false, x: 0.2, y: 0.2, w: 0.4, h: 0.4 });
    fog = addStroke(fog, { kind: 'brush', cover: true, radius: 0.05, points: [0.3, 0.3] });
    const map = { ...harbor(), fog };
    expect(isCovered(map, 0.1, 0.1)).toBe(true);
    expect(isCovered(map, 0.5, 0.5)).toBe(false);
    expect(isCovered(map, 0.3, 0.3)).toBe(true);
  });

  it('measures a brush in shares of the width, also up and down', () => {
    const map = { ...harbor(), fog: addStroke(undefined, { kind: 'brush', cover: true, radius: 0.05, points: [0.2, 0.5, 0.6, 0.5] }) };
    expect(isCovered(map, 0.4, 0.5)).toBe(true);
    // The map is twice as wide as high: 0.05 of the width is 0.1 of the height.
    expect(isCovered(map, 0.4, 0.59)).toBe(true);
    expect(isCovered(map, 0.4, 0.61)).toBe(false);
    expect(isCovered(map, 0.66, 0.5)).toBe(false);
  });

  it('does not start a fog by uncovering', () => {
    expect(addStroke(undefined, { kind: 'rect', cover: false, x: 0, y: 0, w: 1, h: 1 })).toBeUndefined();
  });

  it('keeps rectangles inside the map', () => {
    expect(rectBetween({ x: 0.5, y: 1.4 }, { x: -0.2, y: 0.5 })).toEqual({ x: 0, y: 0.5, w: 0.5, h: 0.5 });
  });
});

describe('cutting out (KA2)', () => {
  it('moves pins and fog along and leaves the original alone', () => {
    const map = { ...harbor(), fog: addStroke(undefined, { kind: 'rect', cover: true, x: 0.2, y: 0.4, w: 0.1, h: 0.2 }) };
    const base = map.layers[0]!;
    const part = cutOut(map, { x: 0.2, y: 0.4, w: 0.2, h: 0.4 }, 'Kai', { width: 400, height: 400 }, new Map([[base.id, image]]));
    expect(part).toMatchObject({ name: 'Kai', width: 400, height: 400, parentId: map.id });
    expect(part.pins.map((p) => [p.x, p.y, p.entryId])).toEqual([
      [0.25, 0.25, 'inn'],
      [0.5, 0.25, 'smuggler'],
    ]);
    expect(part.pins[0]!.layerId).toBe(part.layers[0]!.id);
    expect(part.layers[0]!.id).not.toBe(base.id);
    expect(part.layers[1]!.image).toBeUndefined();
    expect(part.fog?.strokes).toEqual([{ kind: 'rect', cover: true, x: 0, y: 0, w: 0.5, h: 0.5 }]);
    expect(map.pins).toHaveLength(3);
  });
});

describe("players' version (KA4, X5)", () => {
  it('has only pins on layers for players that are not covered', () => {
    const map = { ...harbor(), fog: addStroke(undefined, { kind: 'rect', cover: true, x: 0.8, y: 0.8, w: 0.2, h: 0.2 }) };
    expect(playerPins(map).map((p) => p.id)).toEqual(['p1']);
  });

  it('carries no fog, no other layers and only the names of entries left out', () => {
    const out = toPlayerMap(harbor(), image, new Map([['inn', 'inn-new']]), (id) => (id === 'smuggler' ? 'Rauk' : id));
    expect(out.layers).toHaveLength(1);
    expect(out.fog).toBeUndefined();
    expect(out.pins.map((p) => [p.entryId, p.label])).toEqual([
      ['inn-new', undefined],
      [undefined, 'Rauk'],
    ]);
  });
});

it('keeps the name on pins of a deleted entry', () => {
  const pins = unlinkPins([harbor()], 'inn', 'Zum Treibholz')[0]!.pins;
  expect(pins[0]).toMatchObject({ label: 'Zum Treibholz' });
  expect(pins[0]!.entryId).toBeUndefined();
  expect(pins[1]!.entryId).toBe('smuggler');
});

it('repairs hand-edited maps and drops unusable ones', () => {
  const [map, ...rest] = normalizeMaps([
    { id: 'm', name: 'Höhle', layers: [{ id: 'l', name: 'Karte', image }], pins: [{ x: 0.5, y: 0.5, layerId: 'gone' }, { x: 'a' }] },
    { id: 'no-layers' },
    null,
  ]);
  expect(rest).toEqual([]);
  expect(map).toMatchObject({ width: 1000, layers: [{ visible: true, forPlayers: false }], pins: [{ x: 0.5, layerId: 'l' }] });
  expect(normalizeMaps('x')).toEqual([]);
});
