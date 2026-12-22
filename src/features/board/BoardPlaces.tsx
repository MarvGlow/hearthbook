import { useTranslation } from 'react-i18next';
import { relationsOf } from '../../core/board/board';
import type { Entry, Id } from '../../core/model/types';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { BoardEntries } from './BoardEntries';
import { BoardWorkspace } from './BoardWorkspace';
import { useBoard } from './useBoard';

/** "Vorbereiten": the board takes the middle and the right column. */
export function BoardMain() {
  const { t } = useTranslation();
  return (
    <main className="shell__content board-main panel stack" aria-label={t('layout.content')}>
      <h2 className="visually-hidden">{t('board.title')}</h2>
      <BoardWorkspace mode="edit" />
    </main>
  );
}

/** Player mode (BN7): the player's own board with what they suspect. */
export function BoardTab() {
  const { t } = useTranslation();
  return (
    <div className="stack player__stack">
      <section className="panel stack" aria-labelledby="board-title">
        <h2 id="board-title" className="label">
          {t('board.title')}
        </h2>
        <BoardWorkspace mode="player" />
      </section>
      <div className="panel">
        <BoardEntries />
      </div>
    </div>
  );
}

/** At the table (BN6): the board with one click, only to look at. */
export function TableBoard() {
  const { t } = useTranslation();
  const { placed } = useBoard();
  const open = useUi((s) => s.tableBoardOpen);
  const setOpen = useUi((s) => s.setTableBoardOpen);
  if (placed.length === 0) return null;
  const toggle = (
    <button type="button" className="button button--small" aria-pressed={open} onClick={() => setOpen(!open)}>
      {t('board.title')}
    </button>
  );
  return (
    <section className="stack" aria-label={t('board.title')}>
      {open ? <BoardWorkspace mode="table" lead={toggle} /> : <div className="row">{toggle}</div>}
    </section>
  );
}

/** BN4: the relations of an entry as sentences; the other entry opens with a click. */
export function EntryRelations({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { campaign, byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const relations = relationsOf(campaign.board, entry.id);
  if (relations.length === 0) return null;

  const side = (id: Id) => {
    if (id === entry.id) return entry.name;
    const other = byId.get(id);
    if (!other) return t('common.unknown');
    return (
      <button type="button" className={`link${other.archived ? ' link--archived' : ''}`} onClick={() => openEntry(id)}>
        {other.archived ? t('links.archivedLink', { name: other.name }) : other.name}
      </button>
    );
  };

  return (
    <ul className="plain-list" aria-label={t('board.title')}>
      {relations.map(({ id, from, to, label, directed }) => {
        const sign = directed ? '→' : '–';
        return (
          <li key={id}>
            {side(from)} {label ? `${sign} ${label} ${sign}` : sign} {side(to)}
          </li>
        );
      })}
    </ul>
  );
}
