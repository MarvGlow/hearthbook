import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { MapWorkspace } from '../maps/MapWorkspace';

/** Maps from the player package: look, zoom, open what the pins stand for. */
export function MapsTab() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const maps = campaign.maps ?? [];
  const mapId = useUi((s) => s.tableMapId);
  const setMapId = useUi((s) => s.setTableMapId);
  const open = maps.find((m) => m.id === mapId) ?? maps[0];

  return (
    <section className="panel stack" aria-labelledby="maps-title">
      <h2 id="maps-title" className="label">
        {t('maps.title')}
      </h2>
      {!open && <p className="empty-hint">{t('maps.playerEmpty')}</p>}
      {maps.length > 1 && (
        <div className="row">
          {maps.map((map) => (
            <button key={map.id} type="button" className="button" aria-pressed={open?.id === map.id} onClick={() => setMapId(map.id)}>
              {map.name}
            </button>
          ))}
        </div>
      )}
      {maps.length === 1 && open && <h3>{open.name}</h3>}
      {open && <MapWorkspace key={open.id} map={open} mode="view" />}
    </section>
  );
}
