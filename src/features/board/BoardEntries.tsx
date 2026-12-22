import { useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import { typeLabel } from '../../core/profiles/registry';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { createLinkedNote } from '../entries/entryRepo';
import { searchEntries } from '../search/searchEntries';
import { placeOnBoard, type DropPoint } from './dropTarget';
import { useBoard } from './useBoard';

const DRAG_DISTANCE = 6;

/** BN2: entries that are not on the board yet; drag them there or tap them. An unknown name becomes a new note. */
export function BoardEntries() {
  const { t, i18n } = useTranslation();
  const { campaign, profile, entries, byId } = useCampaign();
  const { board } = useBoard();
  const [query, setQuery] = useState('');
  const [drag, setDrag] = useState<(DropPoint & { name: string }) | null>(null);
  const name = query.trim();
  const onBoard = new Set(board.nodes.map((n) => n.entryId));
  const missing = entries.filter((e) => !e.archived && !onBoard.has(e.id));
  const list = name
    ? searchEntries(name, missing, (id) => byId.get(id)?.name)
    : [...missing].sort((a, b) => a.name.localeCompare(b.name, i18n.language, { numeric: true }));
  const known = entries.some((e) => e.name.toLowerCase() === name.toLowerCase());

  async function create() {
    setQuery('');
    placeOnBoard((await createLinkedNote(campaign.id, profile, name)).id, null);
  }

  return (
    <section className="stack" aria-labelledby="board-add">
      <h2 id="board-add" className="label">
        {t('board.add')}
      </h2>
      <input
        className="input"
        type="search"
        value={query}
        aria-label={t('board.addSearch')}
        placeholder={t('board.addSearch')}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !name) return;
          const first = list[0];
          if (first) {
            placeOnBoard(first.id, null);
            setQuery('');
          } else if (!known) void create();
        }}
      />
      {name && !known && (
        <button type="button" className="button board-add__new" onClick={() => void create()}>
          {t('board.createEntry', { name })}
        </button>
      )}
      <p className="muted small">{list.length > 0 ? t('board.addHint') : name ? t('board.noMatch') : t('board.allPlaced')}</p>
      <ul className="board-add__list">
        {list.map((entry) => (
          <li key={entry.id}>
            <EntryRow entry={entry} typeName={typeLabel(profile, entry.type, i18n.language)} onDrag={setDrag} />
          </li>
        ))}
      </ul>
      {drag &&
        createPortal(
          <div className="board-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
            {drag.name}
          </div>,
          document.body,
        )}
    </section>
  );
}

interface RowProps {
  entry: KnownEntry;
  typeName: string;
  onDrag: (at: (DropPoint & { name: string }) | null) => void;
}

/** Pointer events instead of drag and drop of the browser, so finger and pen work like the mouse. */
function EntryRow({ entry, typeName, onDrag }: RowProps) {
  const { t } = useTranslation();
  const start = useRef<DropPoint | null>(null);
  const dragging = useRef(false);

  function finish(event: PointerEvent, drop: boolean) {
    if (dragging.current) {
      onDrag(null);
      if (drop) placeOnBoard(entry.id, { x: event.clientX, y: event.clientY });
    }
    start.current = null;
  }

  return (
    <button
      type="button"
      className="button board-add__item"
      aria-label={t('board.addItem', { name: entry.name })}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        start.current = { x: event.clientX, y: event.clientY };
        dragging.current = false;
      }}
      onPointerMove={(event) => {
        if (!start.current) return;
        if (!dragging.current) {
          if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) < DRAG_DISTANCE) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        onDrag({ x: event.clientX, y: event.clientY, name: entry.name });
      }}
      onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)}
      onClick={(event) => {
        // The click at the end of a drag is not a tap; a click by keyboard always counts.
        if (event.detail === 0 || !dragging.current) placeOnBoard(entry.id, null);
        dragging.current = false;
      }}
    >
      <span className="board-add__grip" aria-hidden="true">
        ⠿
      </span>
      <span className="board-add__name">{entry.name}</span>
      <span className="board-add__type" title={typeName}>
        <Icon name={typeIcon(entry.type)} className="icon--type" />
      </span>
    </button>
  );
}
