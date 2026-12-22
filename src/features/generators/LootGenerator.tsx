import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { useLocalize } from '../../core/profiles/useLocalize';
import type { LootGeneratorDef } from '../../core/profiles/types';
import { rollLoot, type LootLine } from '../../core/tables/generators';
import { rollTable } from '../../core/tables/tables';
import { useCampaign } from '../campaign/CampaignContext';
import { EntryCreated, type CreatedEntry } from './EntryCreated';
import { createItem } from './generatorRepo';
import { NoteButton } from './NoteButton';
import { RewardButton } from './RewardButton';
import { recordRoll, useTables } from './useTables';

export interface LootState {
  variant: string;
  lines: LootLine[];
  /** Items made from a line, by line id. */
  created: Record<number, CreatedEntry>;
  rewarded: boolean;
  noted: boolean;
}

interface Props {
  def: LootGeneratorDef;
  state: LootState | null;
  onChange: (state: LootState | null) => void;
}

/** ZG2: rolls money and items from the profile's tables. */
export function LootGenerator({ def, state, onChange }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const { context } = useTables();
  const variantId = useId();
  const [variant, setVariant] = useState(state?.variant ?? def.variants[0]?.key ?? '');

  function roll() {
    const lines = rollLoot(def, variant, context);
    onChange({ variant, lines, created: {}, rewarded: false, noted: false });
    recordRoll(t('generators.tab.loot'), lines.map((l) => l.text).join('; ') || t('generators.lootEmpty'));
  }

  function change(id: number, next: LootLine | null) {
    if (!state) return;
    onChange({
      ...state,
      lines: next ? state.lines.map((l) => (l.id === id ? next : l)) : state.lines.filter((l) => l.id !== id),
      created: Object.fromEntries(Object.entries(state.created).filter(([key]) => Number(key) !== id)),
      rewarded: false,
      noted: false,
    });
  }

  function reroll(line: LootLine) {
    const table = context.lookup(line.tableId);
    if (!table) return;
    const result = rollTable(table, context);
    change(line.id, { ...result, id: line.id, money: line.money });
    recordRoll(table.name, result.text);
  }

  return (
    <div className="stack">
      <div className="generators__choose">
        <label className="field" htmlFor={variantId}>
          <span className="label">{t('generators.lootKind')}</span>
          <select id={variantId} className="select" value={variant} onChange={(event) => setVariant(event.target.value)}>
            {def.variants.map((v) => (
              <option key={v.key} value={v.key}>
                {lt(v.label)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button button--primary" onClick={roll}>
          {t(state ? 'generators.again' : 'generators.rollLoot')}
        </button>
      </div>
      {!state && <p className="empty-hint small">{t('generators.lootHint')}</p>}
      {state && (
        <div className="stack" aria-live="polite">
          {state.lines.length === 0 && <p>{t('generators.lootEmpty')}</p>}
          <ul className="plain-list generators__results">
            {state.lines.map((line) => {
              const created = state.created[line.id];
              return (
                <li key={line.id} className="generators__result">
                  <span className="generators__text">{line.text}</span>
                  <span className="row">
                    {created ? (
                      <EntryCreated entry={created} />
                    ) : (
                      !line.money && (
                        <button
                          type="button"
                          className="button button--small"
                          aria-label={t('generators.asItemLabel', { text: line.text })}
                          onClick={async () => {
                            const { id, name } = await createItem(campaign.id, profile, line.text, line.item);
                            onChange({ ...state, created: { ...state.created, [line.id]: { id, name } } });
                          }}
                        >
                          {t('generators.asItem')}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      className="button button--small button--ghost"
                      aria-label={t('generators.rerollLabel', { text: line.text })}
                      title={t('generators.reroll')}
                      onClick={() => reroll(line)}
                    >
                      <Icon name="reroll" />
                    </button>
                    <button
                      type="button"
                      className="button button--small button--ghost"
                      aria-label={t('recap.removeItem', { text: line.text })}
                      title={t('common.remove')}
                      onClick={() => change(line.id, null)}
                    >
                      <Icon name="close" />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {state.lines.length > 0 && (
            <div className="row">
              <NoteButton
                title={t('generators.tab.loot')}
                text={state.lines.map((l) => l.text).join('; ')}
                done={state.noted}
                onDone={() => onChange({ ...state, noted: true })}
              />
              <RewardButton
                text={state.lines.map((l) => l.text).join('; ')}
                done={state.rewarded}
                onDone={() => onChange({ ...state, rewarded: true })}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
