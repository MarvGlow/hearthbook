import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { emptyBoard, type BoardEntry } from '../../core/board/board';
import type { BoardNode, Id, Relation, RelationBoard } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { linkIdsOf } from '../entries/entryRepo';

export interface PlacedEntry extends BoardEntry {
  entry: KnownEntry;
  node: BoardNode;
}

const NO_BOARD = emptyBoard();

/** The board of the open campaign with the entries behind its nodes. */
export function useBoard(): { board: RelationBoard; placed: PlacedEntry[] } {
  const { campaign, byId } = useCampaign();
  const board = campaign.board ?? NO_BOARD;
  const placed = useMemo(
    () =>
      board.nodes.flatMap((node) => {
        const entry = byId.get(node.entryId);
        return entry ? [{ entry, node, id: entry.id, type: entry.type, tags: entry.tags, links: linkIdsOf(entry) }] : [];
      }),
    [board.nodes, byId],
  );
  return { board, placed };
}

/** A relation as one line of text, e.g. "Brom → Vater von → Ilva". */
export function useRelationText(): (relation: Relation) => string {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const nameOf = (id: Id) => byId.get(id)?.name ?? t('common.unknown');
  return ({ from, to, label, directed }) =>
    t(directed ? 'board.sentenceDirected' : 'board.sentence', {
      from: nameOf(from),
      to: nameOf(to),
      label: label || t('board.relationUnnamed'),
    });
}
