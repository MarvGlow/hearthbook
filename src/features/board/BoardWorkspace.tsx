import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import {
  boardContent,
  edges,
  filterEntries,
  freeSpot,
  isFiltering,
  linkPairs,
  nodeAt,
  NODE_SIZE,
  type BoardEntry,
  type Edge,
} from '../../core/board/board';
import type { BoardNode, Id } from '../../core/model/types';
import { typeLabel } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { toast } from '../../core/ui/toast';
import { useMaximized } from '../../core/ui/useMaximized';
import { usePanZoom, ZOOM_STEP, type StrokeHandlers } from '../../core/viewport/usePanZoom';
import { toFrame, type Point } from '../../core/viewport/viewport';
import { useCampaign } from '../campaign/CampaignContext';
import { linkIdsOf } from '../entries/entryRepo';
import { MediaImage } from '../media/MediaImage';
import { BoardEntries } from './BoardEntries';
import { BoardFilterBar } from './BoardFilterBar';
import { NodeEditor, RelationEditor, type Corner } from './BoardEditors';
import { addRelation, moveNode, placeEntry } from './boardRepo';
import { registerBoard } from './dropTarget';
import { useBoard, useRelationText, type PlacedEntry } from './useBoard';
import '../maps/maps.css';
import './board.css';

/** edit: "Vorbereiten"; player: the player's own board; table: only look (BN6). */
export type BoardMode = 'edit' | 'player' | 'table';
type Selection = { kind: 'entry' | 'relation'; id: Id };

const KEY_STEP = 20;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function fail(error: unknown) {
  toast(error instanceof Error ? error.message : String(error), 'error');
}

interface Props {
  mode: BoardMode;
  /** Shown at the start of the toolbar. */
  lead?: ReactNode;
}

/** The relation board (BN1–BN10): entries as nodes, labeled relations between them. */
export function BoardWorkspace({ mode, lead }: Props) {
  const { t, i18n } = useTranslation();
  const { campaign, profile, byId } = useCampaign();
  const { board, placed } = useBoard();
  const relationText = useRelationText();
  const openEntry = useUi((s) => s.openEntry);
  const filter = useUi((s) => s.boardFilter);
  const showLinks = useUi((s) => s.boardLinks);
  const setShowLinks = useUi((s) => s.setBoardLinks);
  const setFocus = useUi((s) => s.setBoardFocus);
  const [maximized, setMaximized] = useMaximized();
  const editable = mode !== 'table';

  /** Player mode: the entries to add lie next to the board. An empty board starts with them, or there is nothing to do on it. */
  const [adding, setAdding] = useState(mode === 'player' && placed.length === 0);
  const listId = useId();
  const [connecting, setConnecting] = useState(false);
  const [connectFrom, setConnectFrom] = useState<Id | null>(null);
  const [selected, setSelected] = useState<Selection | null>(() => {
    const id = useUi.getState().boardFocusId;
    return editable && id ? { kind: 'entry', id } : null;
  });
  /** A node on its way, shown there until the stored board follows. */
  const [drag, setDrag] = useState<BoardNode | null>(null);
  /** The new line while it is drawn. */
  const [wire, setWire] = useState<{ from: Id; to: Point } | null>(null);
  const [seen, setSeen] = useState(board);
  if (seen !== board) {
    setSeen(board);
    setDrag(null);
  }

  useEffect(() => setFocus(null), [setFocus]);

  const visible = filterEntries(placed, filter, board.relations);
  const visibleNodes = visible.map((p) => p.node);
  const positions = new Map<Id, Point>(visibleNodes.map((n) => [n.entryId, drag?.entryId === n.entryId ? drag : n]));
  const lines = edges(board.relations, positions);
  const pairs = showLinks ? linkPairs(visible, board.relations) : [];

  function moveHandlers(node: BoardNode): StrokeHandlers {
    let grip: Point = { x: 0, y: 0 };
    let last: Point = node;
    return {
      start: (at) => {
        grip = { x: at.x - node.x, y: at.y - node.y };
        panZoom.hold();
      },
      move: (at) => {
        last = { x: at.x - grip.x, y: at.y - grip.y };
        setDrag({ entryId: node.entryId, ...last });
      },
      end: () => void moveNode(campaign.id, node.entryId, last).catch(fail),
      cancel: () => setDrag(null),
    };
  }

  function connectHandlers(node: BoardNode): StrokeHandlers {
    let last: Point = node;
    return {
      start: () => {
        setConnectFrom(null);
      },
      move: (at) => {
        last = at;
        setWire({ from: node.entryId, to: at });
      },
      end: () => {
        setWire(null);
        const target = nodeAt(visibleNodes, last);
        if (target) connect(node.entryId, target.entryId);
      },
      cancel: () => setWire(null),
    };
  }

  const panZoom = usePanZoom(boardContent(visibleNodes), {
    grab: (target) => {
      const id = editable ? target.closest('[data-entry-id]')?.getAttribute('data-entry-id') : undefined;
      const node = visibleNodes.find((n) => n.entryId === id);
      if (!node) return null;
      return connecting ? connectHandlers(node) : moveHandlers(node);
    },
    onTap: () => {
      setSelected(null);
      setConnectFrom(null);
    },
  });
  const { setElement, view, center, fromClient, hold } = panZoom;

  function connect(from: Id, to: Id) {
    if (from === to) return;
    // Drawn again without a label: it is the same relation, still waiting for its label.
    const unnamed = board.relations.find((r) => r.from === from && r.to === to && !r.label);
    if (unnamed) {
      setSelected({ kind: 'relation', id: unnamed.id });
      return;
    }
    addRelation(campaign.id, from, to)
      .then((id) => setSelected({ kind: 'relation', id }))
      .catch(fail);
  }

  function choose(id: Id) {
    if (!editable) {
      openEntry(id);
    } else if (!connecting) {
      setSelected({ kind: 'entry', id });
    } else if (connectFrom === null) {
      setSelected(null);
      setConnectFrom(id);
    } else {
      setConnectFrom(null);
      connect(connectFrom, id);
    }
  }

  /** Puts an entry on the board, at a point of the window or at a free place in the middle. */
  async function place(id: Id, client: { x: number; y: number } | null) {
    const at = client && fromClient(client.x, client.y);
    // Let go next to the board: that was a change of mind.
    if (client && !at) return;
    if (at) hold();
    await placeEntry(campaign.id, id, at ?? freeSpot(board.nodes, center));
    const entry = byId.get(id);
    if (!entry) return;
    const added = { ...entry, links: linkIdsOf(entry) };
    if (!filterEntries<BoardEntry>([...placed, added], filter, board.relations).includes(added)) toast(t('board.hiddenByFilter', { name: entry.name }));
  }

  // The list of entries lies in another column; it always reaches the newest state.
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  });
  useEffect(() => (editable ? registerBoard((id, at) => void latest.current(id, at).catch(fail)) : undefined), [editable]);

  const selectedEntry = selected?.kind === 'entry' ? visible.find((p) => p.id === selected.id) : undefined;
  const selectedLine = selected?.kind === 'relation' ? lines.find((l) => l.relation.id === selected.id) : undefined;
  // The editor of a relation needs the room of the list.
  const listOpen = adding && !selectedLine;
  /** The editor lies in the corner of the frame that is farthest from the selection. */
  const selectedAt = toFrame(view, (selectedEntry ? positions.get(selectedEntry.id) : selectedLine?.label) ?? { x: 0, y: 0 });
  const corner: Corner = {
    vertical: selectedAt.y > panZoom.frame.height / 2 ? 'top' : 'bottom',
    horizontal: selectedAt.x > panZoom.frame.width / 2 ? 'left' : 'right',
  };
  const wireFrom = wire && positions.get(wire.from);

  return (
    <div className={`map-workspace board map-workspace--${mode === 'player' ? 'view' : mode}${maximized ? ' map-workspace--max' : ''}`}>
      <div className="map-tools board-tools">
        {lead}
        {mode === 'player' && (
          <button
            type="button"
            className="button button--small button--primary"
            aria-expanded={listOpen}
            aria-controls={listOpen ? listId : undefined}
            onClick={() => {
              setAdding(!listOpen);
              if (listOpen) return;
              setSelected(null);
              setConnecting(false);
              setConnectFrom(null);
            }}
          >
            {t(listOpen ? 'board.addClose' : 'board.addOpen')}
          </button>
        )}
        {editable && (
          <div className="row" role="group" aria-label={t('board.tools')}>
            {[false, true].map((on) => (
              <button
                key={String(on)}
                type="button"
                className="button button--small"
                aria-pressed={connecting === on}
                onClick={() => {
                  setConnecting(on);
                  if (on) setAdding(false);
                  setConnectFrom(null);
                  setSelected(null);
                }}
              >
                {t(on ? 'board.connect' : 'board.arrange')}
              </button>
            ))}
          </div>
        )}
        <BoardFilterBar placed={placed} shown={visible.length} editable={editable} onChange={panZoom.fit} />
        <button type="button" className="button button--small" aria-pressed={showLinks} title={t('board.linksHint')} onClick={() => setShowLinks(!showLinks)}>
          {t('board.links')}
        </button>
        <button type="button" className="button button--small map-tools__max" aria-pressed={maximized} onClick={() => setMaximized(!maximized)}>
          <Icon name={maximized ? 'minimize' : 'maximize'} /> {maximized ? t('maps.minimize') : t('maps.maximize')}
        </button>
      </div>
      <div className="board-body">
        {listOpen && (
          <div id={listId} className="board-side">
            <BoardEntries />
          </div>
        )}
        <div className="map-area">
          {connecting && (
            <p className="board-hint small" role="status">
              {connectFrom ? t('board.connectFrom', { name: byId.get(connectFrom)?.name ?? '' }) : t('board.connectHint')}
            </p>
          )}
          <div
            ref={setElement}
            className={`map-frame board-frame${connecting ? ' board-frame--connect' : ''}`}
            tabIndex={0}
            role="group"
            aria-label={`${t('board.region')}. ${t(editable ? 'board.keys' : 'board.keysView')}`}
            {...panZoom.handlers}
          >
            <div className="map-stage" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
              <svg className="board-lines" width="1" height="1" aria-hidden="true">
                {pairs.map(([a, b]) => {
                  const from = positions.get(a);
                  const to = positions.get(b);
                  return from && to && <line key={`${a} ${b}`} className="board-lines__link" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />;
                })}
                {lines.map((line) => (
                  <Line
                    key={line.relation.id}
                    line={line}
                    selected={line === selectedLine}
                    onSelect={editable ? () => setSelected({ kind: 'relation', id: line.relation.id }) : undefined}
                  />
                ))}
                {wire && wireFrom && <line className="board-lines__wire" x1={wireFrom.x} y1={wireFrom.y} x2={wire.to.x} y2={wire.to.y} />}
              </svg>
              {visible.map((p) => (
                <NodeButton
                  key={p.id}
                  placed={p}
                  at={positions.get(p.id) ?? p.node}
                  typeName={typeLabel(profile, p.entry.type, i18n.language)}
                  selected={p === selectedEntry || p.id === connectFrom}
                  onChoose={(byKeyboard) => {
                    // The click at the end of a drag is not a choice.
                    if (byKeyboard || !panZoom.wasMoved()) choose(p.id);
                  }}
                  onNudge={
                    editable && !connecting
                      ? (dx, dy) => {
                          hold();
                          void moveNode(campaign.id, p.id, { x: p.node.x + dx * KEY_STEP, y: p.node.y + dy * KEY_STEP }).catch(fail);
                        }
                      : undefined
                  }
                />
              ))}
              {lines.map((line) => {
                const { id, label, color } = line.relation;
                const className = `board-label board-color--${color ?? 'none'}${line === selectedLine ? ' board-label--selected' : ''}`;
                const style = { left: line.label.x, top: line.label.y };
                if (editable) {
                  return (
                    <button
                      key={id}
                      type="button"
                      className={className}
                      style={style}
                      aria-label={relationText(line.relation)}
                      title={relationText(line.relation)}
                      onClick={() => setSelected({ kind: 'relation', id })}
                    >
                      {label || '…'}
                    </button>
                  );
                }
                return label ? (
                  <span key={id} className={className} style={style} title={relationText(line.relation)}>
                    {label}
                  </span>
                ) : null;
              })}
            </div>
            {visible.length === 0 && (
              <p className="board-empty empty-hint">{t(isFiltering(filter) && placed.length > 0 ? 'board.emptyFilter' : mode === 'player' ? 'board.emptyPlayer' : 'board.empty')}</p>
            )}
          </div>
          <div className="map-area__zoom">
            <button type="button" className="button button--small" aria-label={t('maps.zoomOut')} title={t('maps.zoomOut')} onClick={() => panZoom.zoomBy(1 / ZOOM_STEP)}>
              −
            </button>
            <button type="button" className="button button--small" aria-label={t('maps.zoomIn')} title={t('maps.zoomIn')} onClick={() => panZoom.zoomBy(ZOOM_STEP)}>
              +
            </button>
            <button type="button" className="button button--small" onClick={panZoom.fit}>
              {t('board.fit')}
            </button>
          </div>
          {editable && selectedEntry && (
            <NodeEditor
              key={selectedEntry.id}
              entry={selectedEntry.entry}
              corner={corner}
              onOpen={() => {
                // Coming back from the entry (player mode), it is selected again.
                if (mode === 'player') setFocus(selectedEntry.id);
                openEntry(selectedEntry.id);
              }}
              onSelectRelation={(id) => {
                // The other end may be hidden by the filter.
                if (!lines.some((l) => l.relation.id === id)) useUi.getState().applyBoardView(null);
                setSelected({ kind: 'relation', id });
              }}
              onConnect={(id) => {
                const other = byId.get(id);
                if (!other) return;
                placeEntry(campaign.id, id, freeSpot(board.nodes, selectedEntry.node))
                  .then(() => {
                    if (!visible.some((p) => p.id === id)) useUi.getState().applyBoardView(null);
                    connect(selectedEntry.id, id);
                  })
                  .catch(fail);
              }}
              onClose={() => setSelected(null)}
            />
          )}
          {editable && selectedLine && (
            <RelationEditor key={selectedLine.relation.id} relation={selectedLine.relation} corner={corner} onClose={() => setSelected(null)} />
          )}
        </div>
      </div>
    </div>
  );
}

function Line({ line, selected, onSelect }: { line: Edge; selected: boolean; onSelect?: () => void }) {
  const { color, directed } = line.relation;
  return (
    <g className={`board-line board-color--${color ?? 'none'}${selected ? ' board-line--selected' : ''}`}>
      {onSelect && <path className="board-line__target" d={line.path} onClick={onSelect} />}
      <path className="board-line__path" d={line.path} />
      {directed && <polygon className="board-line__arrow" points={line.arrow} />}
    </g>
  );
}

interface NodeProps {
  placed: PlacedEntry;
  at: Point;
  typeName: string;
  selected: boolean;
  onChoose: (byKeyboard: boolean) => void;
  /** Steps of the arrow keys; missing where nodes cannot be moved. */
  onNudge?: (dx: number, dy: number) => void;
}

function NodeButton({ placed: { entry }, at, typeName, selected, onChoose, onNudge }: NodeProps) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  return (
    <button
      type="button"
      data-entry-id={entry.id}
      className={`board-node${selected ? ' board-node--selected' : ''}${entry.archived ? ' board-node--archived' : ''}`}
      style={{ left: at.x, top: at.y, width: NODE_SIZE.width, height: NODE_SIZE.height }}
      title={entry.name}
      onClick={(event) => onChoose(event.detail === 0)}
      onKeyDown={(event) => {
        const step = ARROWS[event.key];
        if (!step || !onNudge) return;
        event.preventDefault();
        onNudge(...step);
      }}
    >
      {entry.image && <MediaImage campaignId={campaign.id} media={entry.image} alt="" size="thumb" />}
      <span className="board-node__text">
        <span className="board-node__name">{entry.name}</span>
        <span className="board-node__type">
          <Icon name={typeIcon(entry.type)} /> {typeName}
          {entry.archived ? ` · ${t('common.archived')}` : ''}
        </span>
      </span>
    </button>
  );
}
