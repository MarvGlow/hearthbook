import { describe, expect, it } from 'vitest';
import type { Relation, RelationBoard } from '../model/types';
import { clampView, fitView } from '../viewport/viewport';
import {
  boardContent,
  edges,
  emptyFilter,
  filterEntries,
  freeSpot,
  linkPairs,
  mergeBoards,
  nodeAt,
  NODE_SIZE,
  normalizeBoard,
  remapBoard,
  removeNode,
  sameFilter,
  toPlayerBoard,
} from './board';

const relation = (id: string, from: string, to: string, label = ''): Relation => ({ id, from, to, label, directed: true });
const board: RelationBoard = {
  nodes: [
    { entryId: 'brom', x: 0, y: 0 },
    { entryId: 'ilva', x: 400, y: 0 },
    { entryId: 'gilde', x: -300, y: 300 },
  ],
  relations: [relation('r1', 'brom', 'ilva', 'Vater von'), relation('r2', 'gilde', 'brom', 'erpresst')],
  views: [{ id: 'v1', name: 'Gilde', filter: { types: [], tags: [], linkedTo: 'gilde' } }],
};
const entries = [
  { id: 'brom', type: 'person', tags: ['hafen', 'alt'], links: [] },
  { id: 'ilva', type: 'person', tags: ['hafen'], links: ['gilde', 'brom'] },
  { id: 'gilde', type: 'faction', tags: [], links: ['ilva', 'nowhere'] },
];

describe('geometry', () => {
  it('finds a place that covers no other node', () => {
    const nodes = [...board.nodes];
    for (let i = 0; i < 30; i++) nodes.push({ entryId: `n${i}`, ...freeSpot(nodes, { x: 0, y: 0 }) });
    for (const a of nodes) {
      for (const b of nodes) {
        if (a === b) continue;
        expect(Math.abs(a.x - b.x) >= NODE_SIZE.width || Math.abs(a.y - b.y) >= NODE_SIZE.height).toBe(true);
      }
    }
    expect(freeSpot([], { x: 12.4, y: 7 })).toEqual({ x: 12, y: 7 });
  });

  it('hits the node under a point, the topmost first', () => {
    expect(nodeAt(board.nodes, { x: 80, y: -20 })?.entryId).toBe('brom');
    expect(nodeAt(board.nodes, { x: 200, y: 0 })).toBeUndefined();
    expect(nodeAt([...board.nodes, { entryId: 'top', x: 10, y: 0 }], { x: 0, y: 0 })?.entryId).toBe('top');
  });

  it('ends a line at the border of the node and bends lines between the same two apart', () => {
    const at = new Map(board.nodes.map((n) => [n.entryId, n]));
    const [single] = edges([relation('r1', 'brom', 'ilva')], at);
    expect(single).toMatchObject({ path: 'M 92 0 Q 200 0 308 0', label: { x: 200, y: 0 } });
    const both = edges([relation('r1', 'brom', 'ilva'), relation('r2', 'ilva', 'brom')], at);
    expect(Math.abs(both[0]!.label.y - both[1]!.label.y)).toBeGreaterThan(30);
    expect(edges([relation('r3', 'brom', 'hidden')], at)).toEqual([]);
  });

  it('fits every node into the frame without enlarging, with room around it', () => {
    const frame = { width: 1000, height: 600 };
    const content = boardContent(board.nodes);
    const view = fitView(content, frame);
    expect(view.scale).toBe(1);
    for (const n of board.nodes) {
      expect(n.x * view.scale + view.x).toBeGreaterThan(NODE_SIZE.width / 2);
      expect(n.x * view.scale + view.x).toBeLessThan(frame.width - NODE_SIZE.width / 2);
    }
    // Can be moved into free space, but not endlessly.
    expect(clampView({ ...view, x: view.x + 300 }, content, frame).x).toBe(view.x + 300);
    expect(clampView({ ...view, x: 99999 }, content, frame).x).toBeLessThan(2000);
  });
});

describe('filter (BN1)', () => {
  const ids = (filter: Partial<RelationBoard['views'][number]['filter']>) =>
    filterEntries(entries, { ...emptyFilter(), ...filter }, board.relations).map((e) => e.id);

  it('filters by type, tag and connected entry', () => {
    expect(ids({})).toEqual(['brom', 'ilva', 'gilde']);
    expect(ids({ types: ['person'] })).toEqual(['brom', 'ilva']);
    expect(ids({ tags: ['hafen', 'alt'] })).toEqual(['brom']);
    expect(filterEntries(entries, { ...emptyFilter(), linkedTo: 'brom' }, []).map((e) => e.id)).toEqual(['brom', 'ilva']);
    expect(ids({ linkedTo: 'gilde', types: ['person'] })).toEqual(['brom', 'ilva']);
  });

  it('compares filters without their order', () => {
    expect(sameFilter({ types: ['a', 'b'], tags: [] }, { types: ['b', 'a'], tags: [] })).toBe(true);
    expect(sameFilter({ types: ['a'], tags: [] }, { types: ['a'], tags: [], linkedTo: 'x' })).toBe(false);
  });

  it('shows each "@" link once, and not where a relation is', () => {
    expect(linkPairs(entries, board.relations)).toEqual([['ilva', 'gilde']]);
  });
});

describe('files', () => {
  const map = new Map([
    ['brom', 'b2'],
    ['ilva', 'i2'],
  ]);

  it('takes an entry off with its relations and out of the views', () => {
    const after = removeNode(board, 'gilde');
    expect(after.nodes.map((n) => n.entryId)).toEqual(['brom', 'ilva']);
    expect(after.relations.map((r) => r.id)).toEqual(['r1']);
    expect(after.views[0]!.filter).toEqual({ types: [], tags: [] });
  });

  it('hands players only the chosen entries, without views', () => {
    const packed = toPlayerBoard(board, map);
    expect(packed.nodes.map((n) => n.entryId)).toEqual(['b2', 'i2']);
    expect(packed.relations).toEqual([{ ...board.relations[0], from: 'b2', to: 'i2' }]);
    expect(packed.views).toEqual([]);
    expect(JSON.stringify(packed)).not.toMatch(/gilde|erpresst/i);
  });

  it("keeps the player's positions and relations when a later package arrives", () => {
    const mine: RelationBoard = {
      nodes: [{ entryId: 'brom', x: 900, y: 900 }, { entryId: 'verdacht', x: 400, y: 0 }],
      relations: [relation('own', 'verdacht', 'brom', 'lügt'), relation('r1', 'brom', 'verdacht', 'alt')],
      views: board.views,
    };
    const merged = mergeBoards(mine, board);
    expect(merged.nodes[0]).toEqual({ entryId: 'brom', x: 900, y: 900 });
    expect(merged.nodes.map((n) => n.entryId)).toEqual(['brom', 'verdacht', 'ilva', 'gilde']);
    expect(merged.nodes[2]).not.toMatchObject({ x: 400, y: 0 });
    expect(merged.relations.map((r) => [r.id, r.label])).toEqual([['own', 'lügt'], ['r1', 'Vater von'], ['r2', 'erpresst']]);
    expect(merged.views).toEqual(board.views);
  });

  it('keeps what is usable of a hand-edited board', () => {
    expect(normalizeBoard(undefined)).toEqual({ nodes: [], relations: [], views: [] });
    expect(normalizeBoard(board)).toEqual(board);
    const broken = {
      nodes: [{ entryId: 'a', x: 1, y: 2 }, { entryId: 'b', x: 'left', y: 0 }, null, { entryId: 'c', x: 0, y: 0 }],
      relations: [{ from: 'a', to: 'c', color: 'pink' }, { from: 'a', to: 'b' }, { from: 'a', to: 'a' }],
      views: [{ name: 'V' }],
    };
    expect(normalizeBoard(broken)).toMatchObject({
      nodes: [{ entryId: 'a' }, { entryId: 'c' }],
      relations: [{ from: 'a', to: 'c', label: '', directed: false }],
      views: [{ name: 'V', filter: { types: [], tags: [] } }],
    });
    expect(normalizeBoard(broken).relations[0]).not.toHaveProperty('color');
    expect(remapBoard(board, new Map([['gilde', 'g2']])).views[0]!.filter.linkedTo).toBe('g2');
  });
});
