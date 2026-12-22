import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { CampaignMap, MapPin } from '../../core/model/types';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { createLinkedNote } from '../entries/entryRepo';
import { EntryPicker } from '../sessions/EntryPicker';
import { updateMap, updatePin } from './mapRepo';

interface Props {
  map: CampaignMap;
  pin: MapPin;
  /** Where it lies on the map: away from the pin. */
  position: 'top' | 'bottom';
  onClose: () => void;
}

/** KA3: entry, own text and layer of the chosen pin. */
export function PinEditor({ map, pin, position, onClose }: Props) {
  const { t } = useTranslation();
  const { campaign, profile, byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const entry = pin.entryId ? byId.get(pin.entryId) : undefined;
  const save = (patch: Partial<MapPin>) => void updatePin(campaign.id, map.id, pin.id, patch);

  return (
    <section
      className={`pin-editor pin-editor--${position} panel stack`}
      aria-label={t('maps.pinEdit')}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className="pin-editor__head">
        {entry ? (
          <>
            <button type="button" className="button button--small pin-editor__entry" aria-label={t('maps.pinOpen', { name: entry.name })} onClick={() => openEntry(entry.id)}>
              @{entry.name}
            </button>
            <button type="button" className="button button--small button--ghost" onClick={() => save({ entryId: undefined })}>
              {t('maps.pinUnlink')}
            </button>
          </>
        ) : (
          <div className="pin-editor__entry">
            <EntryPicker label={t('maps.pinEntry')} placeholder={t('maps.pinEntryPlaceholder')} exclude={[]} onPick={(entryId) => save({ entryId })} />
          </div>
        )}
        <button type="button" className="button button--small button--ghost" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="pin-editor__fields">
        <label className="field">
          <span className="label">{t('maps.pinLabel')}</span>
          <DraftInput value={pin.label ?? ''} placeholder={t('maps.pinLabelPlaceholder')} onCommit={(label) => save({ label: label.trim() || undefined })} />
        </label>
        <label className="field">
          <span className="label">{t('maps.pinLayer')}</span>
          <select className="select" value={pin.layerId} onChange={(event) => save({ layerId: event.target.value })}>
            {[...map.layers].reverse().map((layer) => (
              <option key={layer.id} value={layer.id}>
                {layer.name}
                {layer.forPlayers ? ` · ${t('maps.forPlayers')}` : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="row">
        {!entry && pin.label && (
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              const created = await createLinkedNote(campaign.id, profile, pin.label ?? '');
              save({ entryId: created.id, label: undefined });
            }}
          >
            {t('maps.pinCreateEntry', { name: pin.label })}
          </button>
        )}
        <button
          type="button"
          className="button button--small button--ghost"
          onClick={() => {
            onClose();
            void updateMap(campaign.id, map.id, (m) => ({ ...m, pins: m.pins.filter((p) => p.id !== pin.id) }));
          }}
        >
          {t('maps.pinDelete')}
        </button>
      </div>
    </section>
  );
}
