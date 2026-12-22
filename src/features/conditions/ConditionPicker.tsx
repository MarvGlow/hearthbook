import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, ProfileIcon } from '../../core/icons/Icon';
import type { IconName } from '../../core/icons/icons';
import { bundleEffects } from '../../core/profiles/effects';
import type { ConditionDef, EffectArea } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import './conditions.css';

export interface ActiveCondition {
  key: string;
  level: number;
}

interface Props {
  /** Who has the conditions, for the labels of the buttons. */
  name?: string;
  active: ActiveCondition[];
  /** Conditions of the profile. */
  conditions: ConditionDef[];
  /** Level 0 ends the condition. */
  onSet: (key: string, level: number) => void;
}

/**
 * Conditions in combat and on the sheet: the active ones as chips, all of the system as tiles to switch
 * on and off, and what the active ones do, bundled by area.
 */
export function ConditionPicker({ name, active, conditions, onSet }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const [open, setOpen] = useState(false);
  const tilesId = useId();
  const levels = new Map(active.map((a) => [a.key, a.level]));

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
        <div id={tilesId} className="condition-tiles" role="group" aria-label={t('conditions.choose')}>
          {conditions.map((def) => {
            const level = levels.get(def.key) ?? 0;
            return (
              <button
                key={def.key}
                type="button"
                className="condition-tile"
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
      )}
      <ConditionEffects active={active} conditions={conditions} />
    </div>
  );
}

/** The active conditions with their level and a button to end each. */
export function ConditionChips({ active, conditions, onSet }: Omit<Props, 'name'>) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const defs = new Map(conditions.map((c) => [c.key, c]));
  if (active.length === 0) return null;
  return (
    <ul className="conditions__active">
      {active.map(({ key, level }) => {
        const def = defs.get(key);
        const label = def ? lt(def.label) : key;
        return (
          <li key={key} className="condition-chip" title={def ? lt(def.short) : undefined}>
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
  const groups = bundleEffects(active, conditions);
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
                    {lt(effect.text)}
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
