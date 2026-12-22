import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { requestAccess } from '../../core/fs/folderAccess';
import { addStroke, isCovered, rectBetween, roundPoint, type Rect } from '../../core/maps/maps';
import { newId } from '../../core/model/ids';
import type { CampaignMap, FogStroke, Id, MapFog, MapPin } from '../../core/model/types';
import { toast } from '../../core/ui/toast';
import { useUi } from '../../core/ui/store';
import { usePanZoom, ZOOM_STEP, type StrokeHandlers } from '../../core/viewport/usePanZoom';
import { toFrame, type Point } from '../../core/viewport/viewport';
import { useCampaign } from '../campaign/CampaignContext';
import { getCampaignFolder } from '../media/mediaRepo';
import { useMediaVersion } from '../media/useMediaUrl';
import { FogLayer } from './FogLayer';
import { placeImage } from './mapImages';
import { updateLayer, updateMap, updatePin } from './mapRepo';
import { PinEditor } from './PinEditor';
import { useLayerUrls } from './useLayerUrls';
import './maps.css';

/** edit: "Vorbereiten"; table: look and edit the fog; view: players only look. */
export type MapMode = 'edit' | 'table' | 'view';
type Tool = 'view' | 'pin' | 'fog' | 'cut';

const TOOLS: Record<MapMode, Tool[]> = { edit: ['view', 'pin', 'fog', 'cut'], table: ['view', 'fog'], view: [] };
const BRUSHES = { brushSmall: 0.012, brushMedium: 0.03, brushLarge: 0.07 } as const;
type BrushSize = keyof typeof BRUSHES;
const UNDO_LIMIT = 30;
/** Smaller rectangles are slips of the pointer. */
const MIN_CUT = 0.02;
const PIN_STEP = 0.01;

interface Props {
  map: CampaignMap;
  mode: MapMode;
  /** Shown while a part is chosen for cutting out (KA2). */
  renderCut?: (rect: Rect, done: () => void) => ReactNode;
  selectedPinId?: Id | null;
  onSelectPin?: (id: Id | null) => void;
}

/** A map with its tools (KA3–KA6). Use `key={map.id}`: another map starts fresh. */
export function MapWorkspace({ map, mode, renderCut, selectedPinId = null, onSelectPin }: Props) {
  const { t } = useTranslation();
  const { campaign, byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const maximized = useUi((s) => s.mapMaximized);
  const setMaximized = useUi((s) => s.setMapMaximized);
  const bump = useMediaVersion((s) => s.bump);

  const [tool, setTool] = useState<Tool>('view');
  const [asPlayer, setAsPlayer] = useState(false);
  const [cover, setCover] = useState(false);
  const [shape, setShape] = useState<'brush' | 'rect'>('brush');
  const [brush, setBrush] = useState<BrushSize>('brushMedium');
  const [undo, setUndo] = useState<(MapFog | undefined)[]>([]);
  const [corner, setCorner] = useState<Point | null>(null);
  const [live, setLive] = useState<FogStroke | null>(null);
  const [cut, setCut] = useState<Rect | null>(null);
  const [cutReady, setCutReady] = useState(false);
  const [drag, setDrag] = useState<{ id: Id; x: number; y: number } | null>(null);
  // Shown at once and replaced by the stored state as soon as that arrives.
  const [fog, setFog] = useState(map.fog);
  const [seen, setSeen] = useState(map);
  if (seen !== map) {
    setSeen(map);
    setFog(map.fog);
    setDrag(null);
  }

  const share = (at: Point): Point => ({ x: at.x / map.width, y: at.y / map.height });

  function fail(error: unknown) {
    toast(error instanceof Error ? error.message : String(error), 'error');
  }

  /** `change` works on the stored fog, so quick strokes never overwrite each other. */
  function changeFog(change: (fog: MapFog | undefined) => MapFog | undefined) {
    setUndo((list) => [...list, fog].slice(-UNDO_LIMIT));
    setFog(change);
    void saveFog(change);
  }

  function saveFog(change: (fog: MapFog | undefined) => MapFog | undefined) {
    return updateMap(campaign.id, map.id, (m) => {
      const { fog: stored, ...rest } = m;
      const next = change(stored);
      return next ? { ...rest, fog: next } : rest;
    }).catch(fail);
  }

  const fogStroke: StrokeHandlers = {
    start: (at) => {
      const p = share(at);
      setCorner(p);
      setLive(
        shape === 'brush'
          ? { kind: 'brush', cover, radius: BRUSHES[brush], points: roundPoint(p) }
          : { kind: 'rect', cover, ...rectBetween(p, p) },
      );
    },
    move: (at) => {
      const p = share(at);
      setLive((stroke) => {
        if (!stroke) return stroke;
        if (stroke.kind === 'rect') return corner ? { ...stroke, ...rectBetween(corner, p) } : stroke;
        const { points, radius } = stroke;
        const lastX = points.at(-2) ?? 0;
        const lastY = points.at(-1) ?? 0;
        // Points closer than a quarter of the brush change nothing anyone can see.
        if (Math.hypot(p.x - lastX, (p.y - lastY) * (map.height / map.width)) < radius / 4) return stroke;
        return { ...stroke, points: [...points, ...roundPoint(p)] };
      });
    },
    end: () => {
      if (live && (live.kind === 'brush' || (live.w > 0 && live.h > 0))) changeFog((f) => addStroke(f, live));
      setLive(null);
    },
    cancel: () => setLive(null),
  };

  const cutStroke: StrokeHandlers = {
    start: (at) => {
      setCorner(share(at));
      setCut(null);
      setCutReady(false);
    },
    move: (at) => corner && setCut(rectBetween(corner, share(at))),
    end: () => {
      if (cut && cut.w >= MIN_CUT && cut.h >= MIN_CUT) setCutReady(true);
      else setCut(null);
    },
    cancel: () => setCut(null),
  };

  const layers = asPlayer ? map.layers.filter((l) => l.forPlayers) : map.layers.filter((l) => l.visible);

  function placePin(at: Point) {
    const p = share(at);
    if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
    const [x, y] = roundPoint(p);
    // New pins are the game master's until they are moved to a layer for players.
    const layer = [...layers].reverse().find((l) => !l.forPlayers) ?? layers.at(-1);
    if (!layer) return;
    const pin: MapPin = { id: newId(), x, y, layerId: layer.id };
    void updateMap(campaign.id, map.id, (m) => ({ ...m, pins: [...m.pins, pin] })).catch(fail);
    onSelectPin?.(pin.id);
  }

  const panZoom = usePanZoom(map, {
    stroke: tool === 'fog' ? fogStroke : tool === 'cut' ? cutStroke : undefined,
    onTap: tool === 'pin' ? placePin : () => onSelectPin?.(null),
  });
  const { view, frame } = panZoom;

  const images = layers.flatMap((l) => (l.image ? [{ ...l, image: l.image }] : []));
  const urls = useLayerUrls(campaign.id, images.map((l) => l.image.path));
  const problems = images.flatMap((l) => {
    const status = urls.get(l.image.path)?.status;
    return status === 'missing' || status === 'noAccess' ? [{ id: l.id, path: l.image.path, status }] : [];
  });

  const shownFog = live ? addStroke(fog, live) : fog;
  const layerIds = new Set(layers.map((l) => l.id));
  const pins = map.pins
    .filter((pin) => layerIds.has(pin.layerId) && !(asPlayer && isCovered({ ...map, fog }, pin.x, pin.y)))
    .map((pin) => (drag?.id === pin.id ? { ...pin, x: drag.x, y: drag.y } : pin));
  const nameOf = (pin: MapPin) => pin.label || (pin.entryId && byId.get(pin.entryId)?.name) || t('maps.pinUnnamed');
  const selected = pins.find((p) => p.id === selectedPinId);
  const selectedAt = selected && toFrame(view, { x: selected.x * map.width, y: selected.y * map.height });

  useEffect(() => {
    if (!maximized) return;
    function onKey(event: KeyboardEvent) {
      // An open preview, a dialog or a field takes its own Escape first.
      if (event.key !== 'Escape' || event.defaultPrevented || useUi.getState().peekId || document.querySelector('dialog[open]')) return;
      setMaximized(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized, setMaximized]);

  function choose(next: Tool) {
    setTool(next);
    setCut(null);
    setCutReady(false);
    if (next === 'fog' || next === 'cut') onSelectPin?.(null);
  }

  function openPin(pin: MapPin) {
    if (tool === 'pin') onSelectPin?.(pin.id);
    else if (pin.entryId && byId.has(pin.entryId)) openEntry(pin.entryId);
    else if (mode === 'edit') onSelectPin?.(pin.id);
  }

  return (
    <div className={`map-workspace map-workspace--${mode}${maximized ? ' map-workspace--max' : ''}`}>
      <div className="map-tools">
        {TOOLS[mode].length > 0 && (
          <div className="row" role="group" aria-label={t('maps.tools')}>
            {TOOLS[mode].map((key) => (
              <button key={key} type="button" className="button button--small" aria-pressed={tool === key} onClick={() => choose(key)}>
                {t(`maps.tool.${key}`)}
              </button>
            ))}
          </div>
        )}
        {mode !== 'view' && (
          <button
            type="button"
            className="button button--small"
            aria-pressed={asPlayer}
            title={t('maps.playerVersionHint')}
            onClick={() => setAsPlayer((on) => !on)}
          >
            {t('maps.playerVersion')}
          </button>
        )}
        {mode === 'table' && !asPlayer && map.layers.length > 1 && (
          <div className="row" role="group" aria-label={t('maps.layers')}>
            {map.layers.map((layer) => (
              <button
                key={layer.id}
                type="button"
                className="chip chip--toggle"
                aria-pressed={layer.visible}
                onClick={() => void updateLayer(campaign.id, map.id, layer.id, { visible: !layer.visible }).catch(fail)}
              >
                {layer.name}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="button button--small map-tools__max" aria-pressed={maximized} onClick={() => setMaximized(!maximized)}>
          {maximized ? t('maps.minimize') : t('maps.maximize')}
        </button>
      </div>

      {tool === 'fog' && (
        <div className="map-tools" role="group" aria-label={t('maps.fogMode')}>
          <div className="row" role="group" aria-label={t('maps.fogMode')}>
            <button type="button" className="button button--small" aria-pressed={!cover} onClick={() => setCover(false)}>
              {t('maps.uncover')}
            </button>
            <button type="button" className="button button--small" aria-pressed={cover} onClick={() => setCover(true)}>
              {t('maps.cover')}
            </button>
          </div>
          <div className="row" role="group" aria-label={t('maps.shape')}>
            <button type="button" className="button button--small" aria-pressed={shape === 'brush'} onClick={() => setShape('brush')}>
              {t('maps.brush')}
            </button>
            <button type="button" className="button button--small" aria-pressed={shape === 'rect'} onClick={() => setShape('rect')}>
              {t('maps.rect')}
            </button>
          </div>
          {shape === 'brush' && (
            <select className="select map-tools__select" aria-label={t('maps.brushSize')} value={brush} onChange={(e) => setBrush(e.target.value as BrushSize)}>
              {(Object.keys(BRUSHES) as BrushSize[]).map((size) => (
                <option key={size} value={size}>
                  {t(`maps.${size}`)}
                </option>
              ))}
            </select>
          )}
          <div className="row">
            <button type="button" className="button button--small" onClick={() => changeFog(() => ({ covered: true, strokes: [] }))}>
              {t('maps.coverAll')}
            </button>
            <button type="button" className="button button--small" onClick={() => changeFog(() => undefined)}>
              {t('maps.uncoverAll')}
            </button>
            <button
              type="button"
              className="button button--small"
              disabled={undo.length === 0}
              onClick={() => {
                const previous = undo.at(-1);
                setUndo(undo.slice(0, -1));
                setFog(previous);
                void saveFog(() => previous);
              }}
            >
              {t('maps.undo')}
            </button>
          </div>
        </div>
      )}
      {(tool === 'pin' || tool === 'cut') && !cutReady && <p className="muted small">{t(`maps.toolHint.${tool}`)}</p>}
      {asPlayer && images.length === 0 && <p className="muted small">{t('maps.playerVersionEmpty')}</p>}

      {problems.map((problem) => (
        <div key={problem.id} className="warning">
          <span>{problem.status === 'missing' ? t('warnings.missingMedia', { path: problem.path }) : t('warnings.noAccessMedia')}</span>
          {problem.status === 'noAccess' && (
            <button
              type="button"
              className="button button--small"
              onClick={async () => {
                const folder = await getCampaignFolder(campaign.id);
                if (folder && (await requestAccess(folder))) bump();
              }}
            >
              {t('warnings.grantAccess')}
            </button>
          )}
        </div>
      ))}

      {cutReady && cut && renderCut?.(cut, () => choose('view'))}

      <div className="map-area">
        <div
          ref={panZoom.setElement}
          className={`map-frame map-frame--${tool}`}
          tabIndex={0}
          role="group"
          aria-roledescription={t('maps.title')}
          aria-label={`${t('maps.region', { name: map.name })}. ${t('maps.keys')}`}
          {...panZoom.handlers}
        >
          <div
            className="map-stage"
            style={{ width: map.width, height: map.height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            {images.map((layer) => {
              const url = urls.get(layer.image.path);
              if (url?.status !== 'ok') return null;
              const { width = map.width, height = map.height } = layer.image;
              const place = placeImage({ width, height }, map);
              return (
                <img
                  key={layer.id}
                  className="map-stage__image"
                  src={url.url}
                  alt={layer.name}
                  draggable={false}
                  style={{ left: place.x, top: place.y, width: place.w, height: place.h }}
                />
              );
            })}
            {shownFog && <FogLayer fog={shownFog} width={map.width} height={map.height} solid={asPlayer} />}
            {live?.kind === 'rect' && <Marquee rect={live} scale={view.scale} />}
            {cut && <Marquee rect={cut} scale={view.scale} />}
          </div>
          {pins.map((pin) => (
            <PinButton
              key={pin.id}
              pin={pin}
              name={nameOf(pin)}
              at={toFrame(view, { x: pin.x * map.width, y: pin.y * map.height })}
              frame={frame}
              passive={tool === 'fog' || tool === 'cut'}
              movable={tool === 'pin'}
              selected={pin.id === selectedPinId}
              onOpen={() => openPin(pin)}
              onMove={(at) => {
                const p = share({ x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale });
                setDrag({ id: pin.id, x: Math.max(0, Math.min(1, p.x)), y: Math.max(0, Math.min(1, p.y)) });
              }}
              onMoved={() => {
                if (!drag) return;
                const [x, y] = roundPoint(drag);
                void updatePin(campaign.id, map.id, pin.id, { x, y }).catch(fail);
              }}
              onNudge={(dx, dy) => {
                const [x, y] = roundPoint({
                  x: Math.max(0, Math.min(1, pin.x + dx * PIN_STEP)),
                  y: Math.max(0, Math.min(1, pin.y + dy * PIN_STEP)),
                });
                void updatePin(campaign.id, map.id, pin.id, { x, y }).catch(fail);
              }}
            />
          ))}
        </div>
        <div className="map-area__zoom">
          <button type="button" className="button button--small" aria-label={t('maps.zoomOut')} title={t('maps.zoomOut')} onClick={() => panZoom.zoomBy(1 / ZOOM_STEP)}>
            −
          </button>
          <button type="button" className="button button--small" aria-label={t('maps.zoomIn')} title={t('maps.zoomIn')} onClick={() => panZoom.zoomBy(ZOOM_STEP)}>
            +
          </button>
          <button type="button" className="button button--small" onClick={panZoom.fit}>
            {t('maps.fit')}
          </button>
        </div>
        {mode === 'edit' && selected && selectedAt && (
          <PinEditor
            key={selected.id}
            map={map}
            pin={selected}
            position={selectedAt.y > frame.height / 2 ? 'top' : 'bottom'}
            onClose={() => onSelectPin?.(null)}
          />
        )}
      </div>
    </div>
  );
}

/** The chosen rectangle; its line stays equally thin at every zoom. */
function Marquee({ rect, scale }: { rect: Rect; scale: number }) {
  return (
    <div
      className="map-stage__marquee"
      style={{
        left: `${rect.x * 100}%`,
        top: `${rect.y * 100}%`,
        width: `${rect.w * 100}%`,
        height: `${rect.h * 100}%`,
        borderWidth: 2 / scale,
      }}
    />
  );
}

interface PinProps {
  pin: MapPin;
  name: string;
  at: Point;
  frame: { width: number; height: number };
  /** Lets the pointer through while drawing. */
  passive: boolean;
  movable: boolean;
  selected: boolean;
  onOpen: () => void;
  /** Point in the frame. */
  onMove: (at: Point) => void;
  onMoved: () => void;
  onNudge: (dx: number, dy: number) => void;
}

function PinButton({ pin, name, at, frame, passive, movable, selected, onOpen, onMove, onMoved, onNudge }: PinProps) {
  const from = useRef<Point | null>(null);
  const moved = useRef(false);
  const outside = frame.width > 0 && (at.x < -80 || at.y < -40 || at.x > frame.width + 80 || at.y > frame.height + 40);

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!from.current) return;
    if (!moved.current && Math.hypot(event.clientX - from.current.x, event.clientY - from.current.y) < 6) return;
    moved.current = true;
    const box = event.currentTarget.parentElement?.getBoundingClientRect();
    if (box) onMove({ x: event.clientX - box.left, y: event.clientY - box.top });
  }

  return (
    <button
      type="button"
      className={`map-pin${selected ? ' map-pin--selected' : ''}${pin.entryId ? '' : ' map-pin--plain'}`}
      style={{ left: at.x, top: at.y, pointerEvents: passive ? 'none' : undefined, visibility: outside ? 'hidden' : undefined }}
      onPointerDown={(event) => {
        if (!movable || event.button !== 0) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        from.current = { x: event.clientX, y: event.clientY };
        moved.current = false;
      }}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        if (from.current && moved.current) onMoved();
        from.current = null;
      }}
      onPointerCancel={() => {
        from.current = null;
      }}
      onClick={() => {
        // The click at the end of a drag is not a choice.
        if (moved.current) moved.current = false;
        else onOpen();
      }}
      onKeyDown={(event) => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (!movable || !step) return;
        event.preventDefault();
        onNudge(step[0] ?? 0, step[1] ?? 0);
      }}
    >
      <span className="map-pin__dot" aria-hidden="true" />
      <span className="map-pin__name">{name}</span>
    </button>
  );
}
