import { addNode, emptyBoard, removeNode, roundPosition } from '../../core/board/board';
import { db } from '../../core/db/database';
import { newId, nowIso } from '../../core/model/ids';
import type { BoardFilter, BoardView, Id, Relation, RelationBoard } from '../../core/model/types';
import { saving } from '../../core/ui/saveStatus';
import type { Point } from '../../core/viewport/viewport';

/** Reads the board, lets `change` make a new one and writes it back in one transaction, so quick changes never overwrite one another. */
async function mutateBoard(campaignId: Id, change: (board: RelationBoard) => RelationBoard): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
      await db.campaigns.update(campaignId, { board: change(campaign.board ?? emptyBoard()), updatedAt: nowIso() });
    }),
  );
}

/** Puts an entry on the board (BN2); one that is already there stays where it is. */
export const placeEntry = (campaignId: Id, entryId: Id, at: Point): Promise<void> =>
  mutateBoard(campaignId, (board) => addNode(board, entryId, at));

export const moveNode = (campaignId: Id, entryId: Id, at: Point): Promise<void> =>
  mutateBoard(campaignId, (board) => ({
    ...board,
    nodes: board.nodes.map((n) => (n.entryId === entryId ? { ...n, ...roundPosition(at) } : n)),
  }));

export const takeOffBoard = (campaignId: Id, entryId: Id): Promise<void> =>
  mutateBoard(campaignId, (board) => removeNode(board, entryId));

/** BN3: joins two entries of the board; returns the id of the new relation. */
export async function addRelation(campaignId: Id, from: Id, to: Id): Promise<Id> {
  const relation: Relation = { id: newId(), from, to, label: '', directed: true };
  await mutateBoard(campaignId, (board) => ({ ...board, relations: [...board.relations, relation] }));
  return relation.id;
}

export const updateRelation = (campaignId: Id, id: Id, patch: Partial<Omit<Relation, 'id'>>): Promise<void> =>
  mutateBoard(campaignId, (board) => ({ ...board, relations: board.relations.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));

export const deleteRelation = (campaignId: Id, id: Id): Promise<void> =>
  mutateBoard(campaignId, (board) => ({ ...board, relations: board.relations.filter((r) => r.id !== id) }));

/** BN10: saves a filter under a name; returns the id of the view. */
export async function addView(campaignId: Id, name: string, filter: BoardFilter): Promise<Id> {
  const view: BoardView = { id: newId(), name: name.trim(), filter };
  await mutateBoard(campaignId, (board) => ({ ...board, views: [...board.views, view] }));
  return view.id;
}

export const updateView = (campaignId: Id, id: Id, patch: Partial<Omit<BoardView, 'id'>>): Promise<void> =>
  mutateBoard(campaignId, (board) => ({ ...board, views: board.views.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));

export const deleteView = (campaignId: Id, id: Id): Promise<void> =>
  mutateBoard(campaignId, (board) => ({ ...board, views: board.views.filter((v) => v.id !== id) }));
