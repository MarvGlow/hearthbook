import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { useLocalize } from '../../core/profiles/useLocalize';
import type { NpcGeneratorDef } from '../../core/profiles/types';
import { rerollNpcField, rollNpc, type NpcResult } from '../../core/tables/generators';
import { useCampaign } from '../campaign/CampaignContext';
import { EntryCreated, type CreatedEntry } from './EntryCreated';
import { createPerson } from './generatorRepo';
import { recordRoll, useTables } from './useTables';

export interface NpcState {
  /** Chosen variant; empty for "Zufällig". */
  variant: string;
  npc: NpcResult;
  created?: CreatedEntry;
}

interface Props {
  def: NpcGeneratorDef;
  state: NpcState | null;
  onChange: (state: NpcState | null) => void;
}

/** ZG3: rolls name, appearance, quirk and motive; the result becomes a new person. */
export function NpcGenerator({ def, state, onChange }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const { context } = useTables();
  const variantId = useId();
  const [variant, setVariant] = useState(state?.variant ?? '');
  const labelOf = (key: string) => lt(def.fields.find((f) => f.key === key)?.label);
  const [saving, setSaving] = useState(false);

  function roll() {
    const npc = rollNpc(def, variant || undefined, context);
    onChange({ variant, npc });
    recordRoll(t('generators.tab.npc'), def.fields.map((f) => npc.values[f.key]).filter(Boolean).join(' · '));
  }

  return (
    <div className="stack">
      <div className="generators__choose">
        {def.variants && (
          <label className="field" htmlFor={variantId}>
            <span className="label">{t('generators.npcKind')}</span>
            <select id={variantId} className="select" value={variant} onChange={(event) => setVariant(event.target.value)}>
              <option value="">{t('generators.anyVariant')}</option>
              {def.variants.map((v) => (
                <option key={v.key} value={v.key}>
                  {lt(v.label)}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" className="button button--primary" onClick={roll}>
          {t(state ? 'generators.again' : 'generators.rollNpc')}
        </button>
      </div>
      {!state && <p className="empty-hint small">{t('generators.npcHint')}</p>}
      {state && (
        <div className="stack" aria-live="polite">
          <dl className="generators__npc">
            {def.fields.map((field) => (
              <div key={field.key} className="generators__result">
                <dt className="label">{lt(field.label)}</dt>
                <dd className="generators__text">{state.npc.values[field.key]}</dd>
                <button
                  type="button"
                  className="button button--small button--ghost"
                  aria-label={t('generators.rerollLabel', { text: lt(field.label) })}
                  title={t('generators.reroll')}
                  onClick={() => onChange({ variant: state.variant, npc: rerollNpcField(def, state.npc, field.key, context) })}
                >
                  <Icon name="reroll" />
                </button>
              </div>
            ))}
          </dl>
          <div className="row">
            {state.created ? (
              <EntryCreated entry={state.created} />
            ) : (
              <button
                type="button"
                className="button button--primary"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const { id, name } = await createPerson(campaign.id, profile, state.npc, labelOf, t('generators.unnamed'));
                    onChange({ ...state, created: { id, name } });
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {t('generators.asPerson')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
