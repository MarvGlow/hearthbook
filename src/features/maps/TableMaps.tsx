import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { CampaignMap, Scene } from '../../core/model/types';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { mutateSession } from '../sessions/sessionRepo';
import { MapWorkspace } from './MapWorkspace';

function useSceneMaps(scene: Scene): { chosen: CampaignMap[]; others: CampaignMap[] } {
  const { i18n } = useTranslation();
  const { campaign } = useCampaign();
  const maps = [...(campaign.maps ?? [])].sort((a, b) => a.name.localeCompare(b.name, i18n.language, { numeric: true }));
  const ids = scene.mapIds ?? [];
  return { chosen: maps.filter((m) => ids.includes(m.id)), others: maps.filter((m) => !ids.includes(m.id)) };
}

/** At the table: maps of the scene with one click, all others from a list; the open one below. */
export function TableMaps({ scene }: { scene: Scene }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const openId = useUi((s) => s.tableMapId);
  const setOpen = useUi((s) => s.setTableMapId);
  const { chosen, others } = useSceneMaps(scene);
  const open = campaign.maps?.find((m) => m.id === openId);
  if (chosen.length + others.length === 0) return null;

  return (
    <section className="stack" aria-label={t('maps.title')}>
      <div className="row">
        <span className="label">{t('maps.title')}</span>
        {chosen.map((map) => (
          <button key={map.id} type="button" className="button button--small" aria-pressed={openId === map.id} onClick={() => setOpen(openId === map.id ? null : map.id)}>
            {map.name}
          </button>
        ))}
        {others.length > 0 && (
          <select
            className="select map-tools__select"
            aria-label={t('maps.other')}
            value={others.some((m) => m.id === openId) ? (openId ?? '') : ''}
            onChange={(event) => setOpen(event.target.value || null)}
          >
            <option value="">{t('maps.other')}</option>
            {others.map((map) => (
              <option key={map.id} value={map.id}>
                {map.name}
              </option>
            ))}
          </select>
        )}
        {open && (
          <button type="button" className="button button--small button--ghost" onClick={() => setOpen(null)}>
            {t('maps.close')}
          </button>
        )}
      </div>
      {open && <MapWorkspace key={open.id} map={open} mode="table" />}
    </section>
  );
}

/** While planning: which maps are at hand in this scene. */
export function SceneMapsField({ session, scene }: { session: SessionRecord; scene: Scene }) {
  const { t } = useTranslation();
  const { chosen, others } = useSceneMaps(scene);
  if (chosen.length + others.length === 0) return null;
  const toggle = (id: string, on: boolean) =>
    void mutateSession(session.id, (copy) => {
      const target = copy.scenes.find((s) => s.id === scene.id);
      if (!target) return;
      const rest = (target.mapIds ?? []).filter((m) => m !== id);
      target.mapIds = on ? [...rest, id] : rest;
    });

  return (
    <fieldset className="choice-group">
      <legend className="label">{t('maps.sceneMaps')}</legend>
      {[...chosen, ...others].map((map) => (
        <label key={map.id} className="choice">
          <input type="checkbox" checked={chosen.includes(map)} onChange={(event) => toggle(map.id, event.target.checked)} />
          <span>{map.name}</span>
        </label>
      ))}
      <p className="muted small map-scene__hint">{t('maps.sceneMapsHint')}</p>
    </fieldset>
  );
}
