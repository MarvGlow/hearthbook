import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { newId } from '../../../core/model/ids';
import type { BlockValue } from '../../../core/model/types';
import type { BlockDef, ConditionDef } from '../../../core/profiles/types';
import { useLocalize } from '../../../core/profiles/useLocalize';
import { Clock } from './Clock';
import { DraftInput, DraftTextarea } from './DraftInput';
import { parseValue, toInt } from './parse';
import { itemTitle } from './itemTitle';
import './blocks.css';

interface Props {
  def: BlockDef;
  value: BlockValue;
  conditions: ConditionDef[];
  onChange: (value: BlockValue) => void;
}

/** E8: shows and edits one core block in detail level "full". */
export function BlockEditor({ def, value, conditions, onChange }: Props) {
  const lt = useLocalize();
  const label = lt(def.label);
  return (
    <section className="block" aria-label={label}>
      <h3 className="label">{label}</h3>
      <BlockBody def={def} value={value} conditions={conditions} onChange={onChange} />
    </section>
  );
}

function BlockBody({ def, value, conditions, onChange }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const free = !def.items?.length;

  switch (value.kind) {
    case 'values': {
      const labels = new Map((def.items ?? []).map((i) => [i.key, lt(i.short ?? i.label)]));
      const fullLabels = new Map((def.items ?? []).map((i) => [i.key, lt(i.label)]));
      const titles = new Map((def.items ?? []).map((i) => [i.key, itemTitle(i, lt)]));
      const set = (index: number, patch: Partial<(typeof value.items)[number]>) =>
        onChange({ ...value, items: value.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
      // Short names (STÄ, RK) fit on tiles; long ones (skills) go into a list of name and value.
      const longNames = [...labels.values()].some((name) => name.length > 7);
      // Text fields (personality, ingredients) need the room more than their names do.
      const textKeys = new Set((def.items ?? []).filter((i) => i.format === 'text').map((i) => i.key));
      // Only text fields: name above a wide input.
      const allText = textKeys.size > 0 && textKeys.size === (def.items ?? []).length;
      const layout = free
        ? 'block__rows'
        : allText
          ? 'block__fields'
          : longNames
            ? 'block__tiles block__tiles--list'
            : 'block__tiles';
      return (
        <>
          <div className={layout}>
            {value.items.map((item, index) =>
              free || !labels.has(item.key) ? (
                <div key={item.key} className="block__row">
                  <DraftInput
                    value={item.label ?? item.key}
                    aria-label={t('blocks.label')}
                    placeholder={t('blocks.label')}
                    onCommit={(v) => set(index, { label: v })}
                  />
                  <DraftInput
                    value={String(item.value)}
                    aria-label={`${item.label ?? item.key}: ${t('blocks.value')}`}
                    placeholder={t('blocks.value')}
                    onCommit={(v) => set(index, { value: parseValue(v) })}
                  />
                  <RemoveButton onClick={() => onChange({ ...value, items: value.items.filter((_, i) => i !== index) })} />
                </div>
              ) : (
                <label
                  key={item.key}
                  className={textKeys.has(item.key) ? 'block__tile block__tile--text' : 'block__tile'}
                  title={titles.get(item.key)}
                >
                  <span className="block__tile-label">{labels.get(item.key)}</span>
                  <DraftInput
                    className="input block__tile-input"
                    value={String(item.value)}
                    aria-label={fullLabels.get(item.key)}
                    onCommit={(v) => set(index, { value: parseValue(v) })}
                  />
                </label>
              ),
            )}
          </div>
          {free && (
            <AddButton
              label={def.addLabel ? lt(def.addLabel) : t('blocks.addValue')}
              onClick={() => onChange({ ...value, items: [...value.items, { key: newId(), label: '', value: '' }] })}
            />
          )}
        </>
      );
    }

    case 'resources': {
      const labels = new Map((def.items ?? []).map((i) => [i.key, lt(i.label)]));
      const set = (index: number, patch: Partial<(typeof value.items)[number]>) =>
        onChange({ ...value, items: value.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
      return (
        <>
          <div className="block__rows">
            {value.items.map((item, index) => {
              const name = labels.get(item.key) ?? item.label ?? '';
              return (
                <div key={item.key} className="block__row">
                  {labels.has(item.key) ? (
                    <span className="block__row-label" title={itemTitle(def.items?.find((i) => i.key === item.key), lt)}>
                      {name}
                    </span>
                  ) : (
                    <DraftInput
                      value={item.label ?? ''}
                      aria-label={t('blocks.label')}
                      placeholder={t('blocks.label')}
                      onCommit={(v) => set(index, { label: v })}
                    />
                  )}
                  <DraftInput
                    className="input block__number"
                    inputMode="numeric"
                    value={String(item.current)}
                    aria-label={`${name}: ${t('blocks.current')}`}
                    onCommit={(v) => set(index, { current: toInt(v, item.current) })}
                  />
                  <span className="muted">{t('blocks.of')}</span>
                  <DraftInput
                    className="input block__number"
                    inputMode="numeric"
                    value={String(item.max)}
                    aria-label={`${name}: ${t('blocks.max')}`}
                    onCommit={(v) => {
                      const max = toInt(v, item.max);
                      // A new resource starts full.
                      set(index, item.current === 0 && item.max === 0 ? { max, current: max } : { max });
                    }}
                  />
                  {!labels.has(item.key) && (
                    <RemoveButton
                      onClick={() => onChange({ ...value, items: value.items.filter((_, i) => i !== index) })}
                    />
                  )}
                  {def.itemText && (
                    <DraftTextarea
                      value={item.text ?? ''}
                      label={`${name || t('blocks.label')}: ${t('blocks.itemText')}`}
                      placeholder={t('blocks.itemText')}
                      onCommit={(v) => set(index, { text: v.trim() ? v : undefined })}
                    />
                  )}
                  {def.brokenText && (
                    <DraftTextarea
                      value={item.brokenText ?? ''}
                      label={`${name || t('blocks.label')}: ${t('blocks.brokenText')}`}
                      placeholder={t('blocks.brokenText')}
                      onCommit={(v) => set(index, { brokenText: v.trim() ? v : undefined })}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {(free || def.repeatable) && (
            <AddButton
              label={def.addLabel ? lt(def.addLabel) : t('blocks.addResource')}
              onClick={() =>
                onChange({ ...value, items: [...value.items, { key: newId(), label: '', current: 0, max: 0 }] })
              }
            />
          )}
        </>
      );
    }

    case 'conditions':
      return <ConditionsEditor value={value} conditions={conditions} onChange={onChange} />;

    case 'abilities': {
      const set = (index: number, patch: Partial<(typeof value.items)[number]>) =>
        onChange({ ...value, items: value.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
      return (
        <>
          <div className="block__abilities">
            {value.items.map((item, index) => (
              <div key={index} className="block__ability">
                <div className="block__row">
                  <DraftInput
                    value={item.name}
                    aria-label={t('blocks.abilityName')}
                    placeholder={t('blocks.abilityName')}
                    onCommit={(v) => set(index, { name: v })}
                  />
                  <DraftInput
                    className="input block__cost"
                    value={item.cost ?? ''}
                    aria-label={t('blocks.abilityCost')}
                    placeholder={t('blocks.abilityCost')}
                    onCommit={(v) => set(index, { cost: v || undefined })}
                  />
                  <RemoveButton onClick={() => onChange({ ...value, items: value.items.filter((_, i) => i !== index) })} />
                </div>
                <DraftTextarea
                  value={item.text}
                  label={`${item.name || t('blocks.abilityName')}: ${t('blocks.abilityText')}`}
                  placeholder={t('blocks.abilityText')}
                  onCommit={(v) => set(index, { text: v })}
                />
              </div>
            ))}
          </div>
          <AddButton
            label={def.addLabel ? lt(def.addLabel) : t('blocks.addAbility')}
            onClick={() => onChange({ ...value, items: [...value.items, { name: '', text: '' }] })}
          />
        </>
      );
    }

    case 'counters': {
      const set = (index: number, patch: Partial<(typeof value.items)[number]>) =>
        onChange({ ...value, items: value.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
      return (
        <>
          <div className="block__rows">
            {value.items.map((item, index) => {
              const clamp = (n: number) => Math.max(0, item.max ? Math.min(item.max, n) : n);
              const name = item.label || t('blocks.label');
              return (
                <div key={item.key} className="block__row">
                  <DraftInput
                    value={item.label}
                    aria-label={t('blocks.label')}
                    placeholder={t('blocks.label')}
                    onCommit={(v) => set(index, { label: v })}
                  />
                  <button
                    type="button"
                    className="button button--small"
                    aria-label={t('blocks.decrease', { label: name })}
                    onClick={() => set(index, { value: clamp(item.value - 1) })}
                  >
                    −
                  </button>
                  <span className="block__counter-value" aria-live="polite">
                    {item.value}
                    {item.max ? ` / ${item.max}` : ''}
                  </span>
                  <button
                    type="button"
                    className="button button--small"
                    aria-label={t('blocks.increase', { label: name })}
                    onClick={() => set(index, { value: clamp(item.value + 1) })}
                  >
                    +
                  </button>
                  <DraftInput
                    className="input block__number"
                    inputMode="numeric"
                    value={item.max ? String(item.max) : ''}
                    aria-label={`${name}: ${t('blocks.max')}`}
                    placeholder={t('blocks.max')}
                    onCommit={(v) => {
                      const max = toInt(v, 0) || undefined;
                      const clock = def.clock || item.segments !== undefined;
                      set(index, {
                        max,
                        segments: clock ? max : undefined,
                        value: max ? Math.min(item.value, max) : item.value,
                      });
                    }}
                  />
                  {item.max ? (
                    <label className="block__clock-toggle small">
                      <input
                        type="checkbox"
                        checked={item.segments !== undefined}
                        onChange={(event) => set(index, { segments: event.target.checked ? item.max : undefined })}
                      />
                      {item.segments !== undefined && <Clock value={item.value} segments={item.segments} />}
                      {t('blocks.clock')}
                    </label>
                  ) : null}
                  <RemoveButton onClick={() => onChange({ ...value, items: value.items.filter((_, i) => i !== index) })} />
                </div>
              );
            })}
          </div>
          <AddButton
            label={def.addLabel ? lt(def.addLabel) : t('blocks.addCounter')}
            onClick={() => onChange({ ...value, items: [...value.items, { key: newId(), label: '', value: 0 }] })}
          />
        </>
      );
    }

    case 'text':
      return (
        <DraftTextarea
          value={value.value}
          label={lt(def.label)}
          placeholder={t('entries.fieldEmpty')}
          onCommit={(v) => onChange({ kind: 'text', value: v })}
        />
      );
  }
}

function ConditionsEditor({
  value,
  conditions,
  onChange,
}: {
  value: Extract<BlockValue, { kind: 'conditions' }>;
  conditions: ConditionDef[];
  onChange: (value: BlockValue) => void;
}) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const [free, setFree] = useState('');
  const defs = new Map(conditions.map((c) => [c.key, c]));
  const active = new Set(value.items.map((i) => i.key));
  const available = conditions.filter((c) => !active.has(c.key));
  const setLevel = (key: string, level: number) =>
    onChange({ ...value, items: value.items.map((i) => (i.key === key ? { ...i, level } : i)) });
  const add = (key: string) => {
    if (!key || active.has(key)) return;
    onChange({ ...value, items: [...value.items, { key, level: 1 }] });
  };

  return (
    <>
      <div className="row">
        {value.items.length === 0 && <span className="muted small">{t('blocks.empty')}</span>}
        {value.items.map((item) => {
          const def = defs.get(item.key);
          const name = def ? lt(def.label) : item.key;
          return (
            <span key={item.key} className="chip chip--condition" title={def ? lt(def.short) : undefined}>
              {name}
              {def?.maxLevel && (
                <>
                  <button
                    type="button"
                    className="chip__button"
                    aria-label={`${name}: ${t('blocks.levelDown')}`}
                    disabled={item.level <= 1}
                    onClick={() => setLevel(item.key, item.level - 1)}
                  >
                    −
                  </button>
                  <span aria-label={t('blocks.level')}>{item.level}</span>
                  <button
                    type="button"
                    className="chip__button"
                    aria-label={`${name}: ${t('blocks.levelUp')}`}
                    disabled={item.level >= def.maxLevel}
                    onClick={() => setLevel(item.key, item.level + 1)}
                  >
                    +
                  </button>
                </>
              )}
              <button
                type="button"
                className="chip__button"
                aria-label={`${name}: ${t('common.remove')}`}
                onClick={() => onChange({ ...value, items: value.items.filter((i) => i.key !== item.key) })}
              >
                ×
              </button>
            </span>
          );
        })}
      </div>
      {conditions.length > 0 ? (
        available.length > 0 && (
          <select
            className="select block__add-condition"
            aria-label={t('blocks.addCondition')}
            value=""
            onChange={(event) => add(event.target.value)}
          >
            <option value="">{t('blocks.addCondition')}</option>
            {available.map((c) => (
              <option key={c.key} value={c.key}>
                {lt(c.label)}
              </option>
            ))}
          </select>
        )
      ) : (
        <form
          className="block__row"
          onSubmit={(event) => {
            event.preventDefault();
            add(free.trim());
            setFree('');
          }}
        >
          <input
            className="input"
            value={free}
            aria-label={t('blocks.addConditionFree')}
            placeholder={t('blocks.addConditionFree')}
            onChange={(event) => setFree(event.target.value)}
          />
          <button type="submit" className="button button--small">
            {t('common.add')}
          </button>
        </form>
      )}
    </>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="button button--small block__add" onClick={onClick}>
      + {label}
    </button>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="button button--small button--ghost" aria-label={t('common.remove')} onClick={onClick}>
      ×
    </button>
  );
}
