/** Stage 8: pure logic of the relation board – geometry, filters, files. No database, no React. */
import { newId } from '../model/ids';
import {
  RELATION_COLORS,
  type BoardFilter,
  type BoardNode,
  type BoardView,
  type Entry,
  type Id,
  type Relation,
  type RelationBoard,
} from '../model/types';
import type { Content, Point } from '../viewport/viewport';

/** Every node has the same size, so lines can be computed without measuring. */
export const NODE_SIZE = { width: 184, height: 60 } as const;
const GAP = 28;

export const emptyBoard = (): RelationBoard => ({ nodes: [], relations: [], views: [] });
export const emptyFilter = (): BoardFilter => ({ types: [], tags: [] });

export const roundPosition = (at: Point): Point => ({ x: Math.round(at.x), y: Math.round(at.y) });

// ---------------------------------------------------------------- geometry

/** The area the nodes take up, for "fit". */
export function boardContent(nodes: readonly BoardNode[]): Content {
  const limits = { room: 700, maxFit: 1, maxScale: 2.5 };
  if (nodes.length === 0) return { x: -400, y: -250, width: 800, height: 500, ...limits };
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const x = Math.min(...xs) - NODE_SIZE.width / 2 - GAP;
  const y = Math.min(...ys) - NODE_SIZE.height / 2 - GAP;
  return {
    x,
    y,
    width: Math.max(...xs) + NODE_SIZE.width / 2 + GAP - x,
    // Below, the zoom buttons lie on the frame.
    height: Math.max(...ys) + NODE_SIZE.height / 2 + 2.5 * GAP - y,
    ...limits,
  };
}

/** The place closest to `at` (on a coarse grid around it) where a new node covers no other. */
export function freeSpot(nodes: readonly BoardNode[], at: Point): Point {
  const free = (p: Point) =>
    nodes.every((n) => Math.abs(n.x - p.x) >= NODE_SIZE.width + GAP / 2 || Math.abs(n.y - p.y) >= NODE_SIZE.height + GAP / 2);
  const stepX = NODE_SIZE.width + 2 * GAP;
  const stepY = NODE_SIZE.height + 2 * GAP;
  for (let ring = 0; ; ring++) {
    const spots: Point[] = [];
    for (let i = -ring; i <= ring; i++) {
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) === ring) spots.push({ x: at.x + i * stepX, y: at.y + j * stepY });
      }
    }
    const distance = (p: Point) => Math.hypot(p.x - at.x, p.y - at.y);
    const spot = spots.filter(free).sort((a, b) => distance(a) - distance(b))[0];
    if (spot) return roundPosition(spot);
  }
}

/** The topmost node under a point. */
export function nodeAt(nodes: readonly BoardNode[], at: Point): BoardNode | undefined {
  return [...nodes]
    .reverse()
    .find((n) => Math.abs(n.x - at.x) <= NODE_SIZE.width / 2 && Math.abs(n.y - at.y) <= NODE_SIZE.height / 2);
}

/** Where the line from the center of a node towards `to` leaves the node. */
function border(center: Point, to: Point): Point {
  const dx = to.x - center.x;
  const dy = to.y - center.y;
  const t = Math.min(1, NODE_SIZE.width / 2 / Math.max(Math.abs(dx), 0.001), NODE_SIZE.height / 2 / Math.max(Math.abs(dy), 0.001));
  return { x: center.x + dx * t, y: center.y + dy * t };
}

export interface Edge {
  relation: Relation;
  /** SVG path. */
  path: string;
  /** SVG polygon of the arrow head. */
  arrow: string;
  label: Point;
}

const PARALLEL_DISTANCE = 44;
const n1 = (value: number) => Math.round(value * 10) / 10;

/** Lines of the relations; several between the same two nodes are bent apart. Relations without both nodes are left out. */
export function edges(relations: readonly Relation[], nodes: ReadonlyMap<Id, Point>): Edge[] {
  const pairKey = (r: Relation) => [r.from, r.to].sort().join(' ');
  const pairs = new Map<string, Relation[]>();
  for (const r of relations) pairs.set(pairKey(r), [...(pairs.get(pairKey(r)) ?? []), r]);
  return relations.flatMap((relation) => {
    const a = nodes.get(relation.from);
    const b = nodes.get(relation.to);
    if (!a || !b) return [];
    const siblings = pairs.get(pairKey(relation)) ?? [];
    // The same side for both directions of a pair, otherwise "A → B" and "B → A" would lie on each other.
    const side = relation.from < relation.to ? 1 : -1;
    const bend = (siblings.indexOf(relation) - (siblings.length - 1) / 2) * PARALLEL_DISTANCE * side;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const control = {
      x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * bend * 2,
      y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * bend * 2,
    };
    const start = border(a, control);
    const end = border(b, control);
    const angle = Math.atan2(end.y - control.y, end.x - control.x);
    const wing = (turn: number) => `${n1(end.x - 13 * Math.cos(angle + turn))},${n1(end.y - 13 * Math.sin(angle + turn))}`;
    return [
      {
        relation,
        path: `M ${n1(start.x)} ${n1(start.y)} Q ${n1(control.x)} ${n1(control.y)} ${n1(end.x)} ${n1(end.y)}`,
        arrow: `${n1(end.x)},${n1(end.y)} ${wing(0.45)} ${wing(-0.45)}`,
        label: { x: n1((start.x + 2 * control.x + end.x) / 4), y: n1((start.y + 2 * control.y + end.y) / 4) },
      },
    ];
  });
}

// ---------------------------------------------------------------- content

export const relationsOf = (board: RelationBoard | undefined, id: Id): Relation[] =>
  (board?.relations ?? []).filter((r) => r.from === id || r.to === id);

/** What a filter needs to know about an entry. */
export interface BoardEntry extends Pick<Entry, 'id' | 'type' | 'tags'> {
  /** Entries this one links to with "@". */
  links: readonly Id[];
}

export const isFiltering = (filter: BoardFilter): boolean =>
  filter.types.length > 0 || filter.tags.length > 0 || filter.linkedTo !== undefined;

export function sameFilter(a: BoardFilter, b: BoardFilter): boolean {
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((value) => y.includes(value));
  return a.linkedTo === b.linkedTo && same(a.types, b.types) && same(a.tags, b.tags);
}

/** BN1: the entries a filter shows. */
export function filterEntries<T extends BoardEntry>(entries: readonly T[], filter: BoardFilter, relations: readonly Relation[]): T[] {
  const center = filter.linkedTo;
  const centerLinks = entries.find((e) => e.id === center)?.links ?? [];
  const connected = (e: T) =>
    e.id === center ||
    centerLinks.includes(e.id) ||
    e.links.includes(center as Id) ||
    relations.some((r) => (r.from === center && r.to === e.id) || (r.to === center && r.from === e.id));
  return entries.filter(
    (e) =>
      (filter.types.length === 0 || filter.types.includes(e.type)) &&
      filter.tags.every((tag) => e.tags.includes(tag)) &&
      (center === undefined || connected(e)),
  );
}

/** BN5: pairs of entries joined by an "@" link in either direction; pairs with a relation already have a line. */
export function linkPairs(entries: readonly BoardEntry[], relations: readonly Relation[]): [Id, Id][] {
  const shown = new Set(entries.map((e) => e.id));
  const done = new Set(relations.flatMap((r) => [`${r.from} ${r.to}`, `${r.to} ${r.from}`]));
  const pairs: [Id, Id][] = [];
  for (const { id, links } of entries) {
    for (const other of links) {
      if (other === id || !shown.has(other) || done.has(`${id} ${other}`)) continue;
      done.add(`${id} ${other}`).add(`${other} ${id}`);
      pairs.push([id, other]);
    }
  }
  return pairs;
}

export function addNode(board: RelationBoard, entryId: Id, at: Point): RelationBoard {
  if (board.nodes.some((n) => n.entryId === entryId)) return board;
  return { ...board, nodes: [...board.nodes, { entryId, ...roundPosition(at) }] };
}

/** Takes an entry off the board with its relations; views no longer ask for it. */
export function removeNode(board: RelationBoard, entryId: Id): RelationBoard {
  return {
    nodes: board.nodes.filter((n) => n.entryId !== entryId),
    relations: board.relations.filter((r) => r.from !== entryId && r.to !== entryId),
    views: board.views.map((view) => {
      if (view.filter.linkedTo !== entryId) return view;
      const { linkedTo: _gone, ...filter } = view.filter;
      return { ...view, filter };
    }),
  };
}

// ---------------------------------------------------------------- files

/** Rewrites entry ids (imports with new ids). */
export function remapBoard(board: RelationBoard, entryIds: ReadonlyMap<Id, Id>): RelationBoard {
  const id = (old: Id) => entryIds.get(old) ?? old;
  return {
    nodes: board.nodes.map((n) => ({ ...n, entryId: id(n.entryId) })),
    relations: board.relations.map((r) => ({ ...r, from: id(r.from), to: id(r.to) })),
    views: board.views.map((v) => (v.filter.linkedTo ? { ...v, filter: { ...v.filter, linkedTo: id(v.filter.linkedTo) } } : v)),
  };
}

/** BN8: only the chosen entries (old id → id in the package) and the relations between them. Views stay with the game master. */
export function toPlayerBoard(board: RelationBoard, entryIds: ReadonlyMap<Id, Id>): RelationBoard {
  return remapBoard(
    {
      nodes: board.nodes.filter((n) => entryIds.has(n.entryId)),
      relations: board.relations.filter((r) => entryIds.has(r.from) && entryIds.has(r.to)),
      views: [],
    },
    entryIds,
  );
}

/**
 * BN8, player side: a later package adds to the player's own board. Their nodes stay where they are, their own
 * relations and views are kept; relations of the game master (same id) get the new version.
 */
export function mergeBoards(mine: RelationBoard, incoming: RelationBoard): RelationBoard {
  let board = mine;
  for (const node of incoming.nodes) {
    if (!board.nodes.some((n) => n.entryId === node.entryId)) board = addNode(board, node.entryId, freeSpot(board.nodes, node));
  }
  const updated = new Map(incoming.relations.map((r) => [r.id, r]));
  return {
    ...board,
    relations: [
      ...board.relations.map((r) => updated.get(r.id) ?? r),
      ...incoming.relations.filter((r) => !board.relations.some((own) => own.id === r.id)),
    ],
  };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const list = <T>(value: unknown): Partial<T>[] => (Array.isArray(value) ? value.filter(isObject) : []) as Partial<T>[];
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

/** A board from a file: hand-edited ones only lose what is not usable. */
export function normalizeBoard(value: unknown): RelationBoard {
  if (!isObject(value)) return emptyBoard();
  const nodes = new Map<Id, BoardNode>();
  for (const { entryId, x, y } of list<BoardNode>(value.nodes)) {
    if (typeof entryId === 'string' && Number.isFinite(x) && Number.isFinite(y)) nodes.set(entryId, { entryId, x: x as number, y: y as number });
  }
  return {
    nodes: [...nodes.values()],
    relations: list<Relation>(value.relations).flatMap(({ id, from, to, label, directed, color }) =>
      from && to && from !== to && nodes.has(from) && nodes.has(to)
        ? [
            {
              id: id ?? newId(),
              from,
              to,
              label: typeof label === 'string' ? label : '',
              directed: directed === true,
              ...(color && RELATION_COLORS.includes(color) ? { color } : {}),
            },
          ]
        : [],
    ),
    views: list<BoardView>(value.views).map(({ id, name, filter }) => ({
      id: id ?? newId(),
      name: typeof name === 'string' && name ? name : '?',
      filter: {
        types: strings(filter?.types),
        tags: strings(filter?.tags),
        ...(typeof filter?.linkedTo === 'string' ? { linkedTo: filter.linkedTo } : {}),
      },
    })),
  };
}
