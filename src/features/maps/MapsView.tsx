import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { buildMap, type Rect } from '../../core/maps/maps';
import { newId } from '../../core/model/ids';
import type { CampaignMap, Id, MapLayer } from '../../core/model/types';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { toast } from '../../core/ui/toast';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { makeCutOut } from './mapImages';
import { addMap, deleteLayer, deleteMap, moveLayer, updateLayer, updateMap } from './mapRepo';
import { MapWorkspace } from './MapWorkspace';
import { useMapImage } from './useMapImage';
import './maps.css';

/** The map open in "Vorbereiten"; without a choice the first one. */
function useOpenMap(): CampaignMap | undefined {
  const { campaign } = useCampaign();
  const mapId = useUi((s) => s.mapId);
  return campaign.maps?.find((m) => m.id === mapId) ?? campaign.maps?.[0];
}

/** Left column: all maps of the campaign and "Neue Karte" (KA1). */
export function MapsSidebar() {
  const { t, i18n } = useTranslation();
  const { campaign } = useCampaign();
  const openMap = useUi((s) => s.openMap);
  const open = useOpenMap();
  const maps = [...(campaign.maps ?? [])].sort((a, b) => a.name.localeCompare(b.name, i18n.language, { numeric: true }));
  const taking = useMapImage(campaign.id, async ({ image, name, source }) => {
    const { width, height } = image;
    const map = buildMap({ name, image, width, height, source }, { base: t('maps.layerBase'), gm: t('maps.layerGm') });
    await addMap(campaign.id, map);
    openMap(map.id);
    toast(t('maps.created', { name }));
  });

  return (
    <div className="stack" onDrop={taking.onDrop} onDragOver={taking.onDragOver}>
      <button type="button" className="button" onClick={taking.choose}>
        {t('maps.new')}
      </button>
      <p className="muted small">{t('maps.newHint')}</p>
      <ul className="scene-list" aria-label={t('maps.title')}>
        {maps.map((map) => (
          <li key={map.id}>
            <button
              type="button"
              className="button scene-list__open"
              aria-current={open?.id === map.id ? 'true' : undefined}
              onClick={() => openMap(map.id)}
            >
              {map.name}
              {map.pins.length > 0 && <span className="muted small"> · {t('maps.pinCount', { count: map.pins.length })}</span>}
            </button>
          </li>
        ))}
      </ul>
      {taking.elements}
    </div>
  );
}

/** Middle and right column: the open map with its layers and pins. */
export function MapsView() {
  const { t } = useTranslation();
  const map = useOpenMap();
  return map ? (
    <OpenMap key={map.id} map={map} />
  ) : (
    <main className="shell__content panel" aria-label={t('layout.content')}>
      <div className="stack">
        <h2>{t('maps.title')}</h2>
        <p className="empty-hint">{t('maps.empty')}</p>
      </div>
    </main>
  );
}

function OpenMap({ map }: { map: CampaignMap }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const openMap = useUi((s) => s.openMap);
  const [pinId, setPinId] = useState<Id | null>(null);
  const [deleting, setDeleting] = useState(false);
  const parent = campaign.maps?.find((m) => m.id === map.parentId);

  return (
    <>
      <main className="shell__content panel" aria-label={t('layout.content')}>
        <div className="stack">
          <DraftInput
            className="entry__name entry__name-input"
            value={map.name}
            aria-label={t('maps.name')}
            title={t('maps.name')}
            onCommit={(name) => name.trim() && void updateMap(campaign.id, map.id, (m) => ({ ...m, name: name.trim() }))}
          />
          <MapWorkspace
            map={map}
            mode="edit"
            selectedPinId={pinId}
            onSelectPin={setPinId}
            renderCut={(rect, done) => <CutForm key={JSON.stringify(rect)} map={map} rect={rect} onDone={done} />}
          />
          <footer className="row">
            {parent && (
              <button type="button" className="link small" onClick={() => openMap(parent.id)}>
                {t('maps.cutFrom', { name: parent.name })}
              </button>
            )}
            {map.source && <span className="muted small">{t('maps.fromPdf', map.source)}</span>}
            <button type="button" className="button button--small button--ghost" style={{ marginLeft: 'auto' }} onClick={() => setDeleting(true)}>
              {t('maps.delete')}
            </button>
          </footer>
        </div>
      </main>
      <aside className="shell__context panel" aria-label={t('layout.context')}>
        <div className="stack">
          <LayersPanel map={map} />
          <PinList map={map} selected={pinId} onSelect={setPinId} />
        </div>
      </aside>
      <ConfirmDialog
        open={deleting}
        title={t('maps.deleteTitle')}
        message={t('maps.deleteMessage', { name: map.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          openMap(null);
          void deleteMap(campaign.id, map.id);
        }}
      />
    </>
  );
}

/** KA2: names the chosen part and makes it a map of its own. */
function CutForm({ map, rect, onDone }: { map: CampaignMap; rect: Rect; onDone: () => void }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const openMap = useUi((s) => s.openMap);
  const [name, setName] = useState(t('maps.cutDefault', { name: map.name }));
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="map-cut"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim() || busy) return;
        setBusy(true);
        try {
          const part = await makeCutOut(campaign.id, map, rect, name.trim());
          await addMap(campaign.id, part);
          toast(t('maps.created', { name: part.name }));
          onDone();
          openMap(part.id);
        } catch (error) {
          toast(error instanceof Error ? error.message : String(error), 'error');
          setBusy(false);
        }
      }}
    >
      <label className="field">
        <span className="label">{t('maps.cutName')}</span>
        <input className="input" value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? t('maps.cutWorking') : t('maps.cutCreate')}
      </button>
      <button type="button" className="button" onClick={onDone}>
        {t('common.cancel')}
      </button>
    </form>
  );
}

/** KA4: layers, the top one first. */
function LayersPanel({ map }: { map: CampaignMap }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  return (
    <section className="stack" aria-labelledby="layers-title">
      <h2 id="layers-title" className="label">
        {t('maps.layers')}
      </h2>
      <ul className="map-layers">
        {[...map.layers].reverse().map((layer) => (
          <LayerRow key={layer.id} map={map} layer={layer} />
        ))}
      </ul>
      <button
        type="button"
        className="button button--small"
        onClick={() =>
          void updateMap(campaign.id, map.id, (m) => ({
            ...m,
            layers: [...m.layers, { id: newId(), name: t('maps.layerN', { number: m.layers.length + 1 }), visible: true, forPlayers: false }],
          }))
        }
      >
        {t('maps.addLayer')}
      </button>
      <p className="muted small">{t('maps.layersHint')}</p>
    </section>
  );
}

/** Images may differ this much in their proportions before the user is told. */
const ASPECT_TOLERANCE = 0.02;

function LayerRow({ map, layer }: { map: CampaignMap; layer: MapLayer }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const [deleting, setDeleting] = useState(false);
  const save = (patch: Partial<MapLayer>) => void updateLayer(campaign.id, map.id, layer.id, patch);
  const index = map.layers.indexOf(layer);
  const onlyImage = layer.image !== undefined && map.layers.filter((l) => l.image).length === 1;
  const taking = useMapImage(campaign.id, async ({ image }) => {
    await updateLayer(campaign.id, map.id, layer.id, { image });
    if (Math.abs((image.width / image.height) * (map.height / map.width) - 1) > ASPECT_TOLERANCE) toast(t('maps.otherShape'));
  });

  return (
    <li className="map-layers__item" onDrop={taking.onDrop} onDragOver={taking.onDragOver}>
      <DraftInput value={layer.name} aria-label={t('maps.layerName')} onCommit={(name) => name.trim() && save({ name: name.trim() })} />
      <div className="map-layers__checks">
        <label className="choice">
          <input type="checkbox" checked={layer.visible} aria-label={t('maps.showLayer', { name: layer.name })} onChange={(event) => save({ visible: event.target.checked })} />
          <span>{t('maps.visible')}</span>
        </label>
        <label className="choice">
          <input type="checkbox" checked={layer.forPlayers} onChange={(event) => save({ forPlayers: event.target.checked })} />
          <span>{t('maps.forPlayers')}</span>
        </label>
      </div>
      {!layer.image && <span className="muted small">{t('maps.layerNoImage')}</span>}
      <div className="row">
        <button type="button" className="button button--small" onClick={taking.choose}>
          {layer.image ? t('maps.layerImageChange') : t('maps.layerImage')}
        </button>
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={t('maps.layerUp', { name: layer.name })}
          title={t('maps.layerUp', { name: layer.name })}
          disabled={index === map.layers.length - 1}
          onClick={() => void moveLayer(campaign.id, map.id, layer.id, 1)}
        >
          <Icon name="up" />
        </button>
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={t('maps.layerDown', { name: layer.name })}
          title={t('maps.layerDown', { name: layer.name })}
          disabled={index === 0}
          onClick={() => void moveLayer(campaign.id, map.id, layer.id, -1)}
        >
          <Icon name="down" />
        </button>
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={`${t('maps.layerDelete')}: ${layer.name}`}
          title={t('maps.layerDelete')}
          disabled={onlyImage || map.layers.length < 2}
          onClick={() => setDeleting(true)}
        >
          <Icon name="close" />
        </button>
      </div>
      {taking.elements}
      <ConfirmDialog
        open={deleting}
        title={t('maps.layerDeleteTitle')}
        message={t('maps.layerDeleteMessage', { name: layer.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          void deleteLayer(campaign.id, map.id, layer.id);
        }}
      />
    </li>
  );
}

function PinList({ map, selected, onSelect }: { map: CampaignMap; selected: Id | null; onSelect: (id: Id) => void }) {
  const { t, i18n } = useTranslation();
  const { byId } = useCampaign();
  const pins = map.pins
    .map((pin) => ({ pin, name: pin.label || (pin.entryId && byId.get(pin.entryId)?.name) || t('maps.pinUnnamed') }))
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language, { numeric: true }));
  return (
    <section className="stack" aria-labelledby="pins-title">
      <h2 id="pins-title" className="label">
        {t('maps.pins')}
      </h2>
      {pins.length === 0 && <p className="muted small">{t('maps.noPins')}</p>}
      <div className="row">
        {pins.map(({ pin, name }) => (
          <button key={pin.id} type="button" className="button button--small" aria-pressed={selected === pin.id} onClick={() => onSelect(pin.id)}>
            {pin.entryId ? `@${name}` : name}
          </button>
        ))}
      </div>
    </section>
  );
}
