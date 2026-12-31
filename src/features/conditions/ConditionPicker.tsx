import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, ProfileIcon } from '../../core/icons/Icon';
import type { IconName } from '../../core/icons/icons';
import { bundleEffects, withOwnConditions } from '../../core/profiles/effects';
import type { ActiveCondition } from '../../core/model/types';
import type { ConditionDef, EffectArea } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { GlossaryText } from '../glossary/GlossaryText';
import './conditions.css';

interface Props {
  /** Who has the conditions, for the labels of the buttons. */
  name?: string;
  active: ActiveCondition[];
  /** Conditions of the profile. */
  conditions: ConditionDef[];
  /** Level 0 ends the condition. */
  onSet: (key: string, level: number) => void;
  /** Offers a form for a condition the system does not have. */
  onAdd?: (condition: ActiveCondition) => void;
}

/**
 * Conditions in combat and on the sheet: the active ones as chips, all of the system as tiles to switch
 * on and off (hindering and helpful apart), own ones, and what the active ones do, bundled by area.
 */
export function ConditionPicker({ name, active, conditions, onSet, onAdd }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const [open, setOpen] = useState(false);
  const tilesId = useId();
  const levels = new Map(active.map((a) => [a.key, a.level]));
  const groups = (['hindering', 'helpful'] as const)
    .map((group) => ({ group, defs: conditions.filter((c) => !!c.helpful === (group === 'helpful')) }))
    .filter((g) => g.defs.length > 0);

  return (
    <div className="stack conditions">
      <ConditionChips active={active} conditions={conditions} onSet={onSet} />
      <button
        type="button"
        className="button button--small conditions__toggle"
        aria-label={name ? t('conditions.chooseFor', { name }) : undefined}
        aria-expanded={open}
        aria-controls={open ? tilesId : undefined}
        onClick={() => setOpen(!open)}
      >
        {t('conditions.choose')} <Icon name={open ? 'chevron-down' : 'chevron-right'} />
      </button>
      {open && (
        <div id={tilesId} className="stack">
          {groups.map(({ group, defs }) => (
            <div key={group} role="group" aria-label={t(`conditions.${group}`)}>
              {groups.length > 1 && <p className="condition-tiles__title">{t(`conditions.${group}`)}</p>}
              <div className="condition-tiles">
                {defs.map((def) => {
                  const level = levels.get(def.key) ?? 0;
                  return (
                    <button
                      key={def.key}
                      type="button"
                      className={def.helpful ? 'condition-tile condition-tile--helpful' : 'condition-tile'}
                      aria-pressed={level > 0}
                      title={lt(def.short)}
                      onClick={() => onSet(def.key, level > 0 ? 0 : 1)}
                    >
                      <ProfileIcon name={def.icon} className="condition-tile__icon" />
                      <span className="condition-tile__label">
                        {lt(def.label)}
                        {def.maxLevel && level > 0 ? ` ${level}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {onAdd && (
            <OwnConditionForm
              onAdd={(own) => {
                // The name of a condition of the system switches that one on.
                const known = conditions.find((c) => lt(c.label).toLowerCase() === own.key.toLowerCase());
                if (!known) onAdd(own);
                else if (!levels.get(known.key)) onSet(known.key, 1);
              }}
            />
          )}
        </div>
      )}
      <ConditionEffects active={active} conditions={conditions} />
    </div>
  );
}

function OwnConditionForm({ onAdd }: { onAdd: (condition: ActiveCondition) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [helpful, setHelpful] = useState(false);
  return (
    <details className="condition-own">
      <summary>{t('conditions.own')}</summary>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const key = name.trim();
          if (!key) return;
          onAdd({ key, level: 1, ...(text.trim() ? { text: text.trim() } : {}), ...(helpful ? { helpful } : {}) });
          setName('');
          setText('');
          setHelpful(false);
        }}
      >
        <label className="field">
          <span className="label">{t('conditions.ownName')}</span>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">
          <span className="label">{t('conditions.ownText')}</span>
          <textarea className="textarea" rows={2} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        <div className="row">
          <label className="choice">
            <input type="checkbox" checked={helpful} onChange={(event) => setHelpful(event.target.checked)} />
            <span>{t('conditions.ownHelpful')}</span>
          </label>
          <button type="submit" className="button" disabled={!name.trim()}>
            {t('common.add')}
          </button>
        </div>
      </form>
    </details>
  );
}

/** The active conditions with their level and a button to end each. */
export function ConditionChips({ active, conditions, onSet }: Omit<Props, 'name' | 'onAdd'>) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const defs = new Map(withOwnConditions(active, conditions).map((c) => [c.key, c]));
  if (active.length === 0) return null;
  return (
    <ul className="conditions__active">
      {active.map(({ key, level }) => {
        const def = defs.get(key);
        const label = def ? lt(def.label) : key;
        return (
          <li key={key} className={def?.helpful ? 'condition-chip condition-chip--helpful' : 'condition-chip'} title={def ? lt(def.short) : undefined}>
            <ProfileIcon name={def?.icon} />
            <span className="condition-chip__label">
              {label}
              {def?.maxLevel ? ` ${level}` : ''}
            </span>
            {def?.maxLevel && (
              <>
                <button type="button" className="condition-chip__button" aria-label={t('conditions.levelDown', { label })} onClick={() => onSet(key, level - 1)}>
                  −
                </button>
                <button
                  type="button"
                  className="condition-chip__button"
                  aria-label={t('conditions.levelUp', { label })}
                  disabled={level >= def.maxLevel}
                  onClick={() => onSet(key, level + 1)}
                >
                  +
                </button>
              </>
            )}
            <button type="button" className="condition-chip__button" aria-label={t('conditions.end', { label })} onClick={() => onSet(key, 0)}>
              <Icon name="close" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const AREA_ICONS: Record<EffectArea, IconName> = {
  rolls: 'rolls',
  actions: 'actions',
  movement: 'movement',
  damage: 'damage',
  target: 'target',
  other: 'info',
};

/** What the active conditions do, bundled by area; short texts of the profile, without calculation. */
function ConditionEffects({ active, conditions }: { active: ActiveCondition[]; conditions: ConditionDef[] }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const groups = bundleEffects(active, withOwnConditions(active, conditions));
  if (groups.length === 0) return null;
  // With a single condition it is clear where an effect comes from.
  const showSources = active.length > 1;

  return (
    <details className="effects" open>
      <summary className="small">
        <Icon name="chevron-right" className="effects__chevron" /> {t('conditions.effects')}
      </summary>
      <div className="effects__groups">
        {groups.map(({ area, effects }) => (
          <section key={area} className="effects__group" aria-label={t(`conditions.area.${area}`)}>
            <h4 className="effects__area">
              <Icon name={AREA_ICONS[area]} /> {t(`conditions.area.${area}`)}
            </h4>
            <ul className="effects__list">
              {effects.map((effect) => (
                <li key={lt(effect.text)} className={effect.tone ? `effects__item effects__item--${effect.tone}` : 'effects__item'}>
                  <span className="effects__mark">
                    {effect.tone && (
                      <>
                        <Icon name={effect.tone} />
                        <span className="visually-hidden">{t(`conditions.${effect.tone}`)}: </span>
                      </>
                    )}
                  </span>
                  <span>
                    <GlossaryText text={lt(effect.text)} rules />
                    {showSources && <span className="muted"> ({effect.sources.map((s) => lt(s.label)).join(', ')})</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}
