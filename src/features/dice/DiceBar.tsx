import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import {
  canApplyAdvantage,
  cryptoDie,
  describeRoll,
  dieSides,
  formatFormula,
  localizeDie,
  parseFormula,
  poolDiceCount,
  range,
  rollPool,
  rollTerms,
  type AdvantageMode,
  type RollResult,
} from '../../core/dice/dice';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { DiceHowTo } from './DiceHowTo';
import { useOwnPool } from './useOwnPool';
import './dice.css';

const ANIMATION_MS = 600;
const FRAME_MS = 60;

/** Any number in the range, only for the rolling animation (not a real roll). */
function scramble(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * T5, W1–W5: bar at the bottom of "Am Tisch" with quick dice, formulas, the last rolls and,
 * if the profile defines them, advantage/disadvantage and a dice pool.
 * `inline`: inside a panel instead of fixed at the bottom (player mode, SP6).
 * `generators`: button for loot, people and random tables (game master, ZG5).
 * `lead`: what stands before the dice in the same row (music, MU3).
 * `compact`: one slim row with the dice of the system and the last result (player mode, below the character).
 */
export function DiceBar({
  inline = false,
  generators = false,
  compact = false,
  lead,
}: { inline?: boolean; generators?: boolean; compact?: boolean; lead?: ReactNode } = {}) {
  const { t, i18n } = useTranslation();
  const { profile } = useCampaign();
  const rolls = useUi((s) => s.rolls);
  const addRoll = useUi((s) => s.addRoll);
  const formulaId = useId();
  const [formula, setFormula] = useState('');
  const [error, setError] = useState(false);
  /** Number shown while the dice are rolling. */
  const [rolling, setRolling] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const quick = profile?.dice.quick ?? ['W20', 'W6'];
  const advantageDie = profile?.dice.advantage?.die;
  const advantageSides = advantageDie ? dieSides(advantageDie) : undefined;
  const pool = profile?.dice.pool;
  const [mode, setMode] = useState<AdvantageMode | null>(null);
  const poolCount = useUi((s) => s.poolCount);
  const setPoolCount = useUi((s) => s.setPoolCount);
  const pick = useUi((s) => s.poolPick);
  const own = useOwnPool();
  const pickedStyle = own?.styles.find((x) => x.key === pick.style);
  const pickedSkill = own?.skills.find((x) => x.key === pick.skill);
  const poolModes = pool?.advantageOn !== undefined && pool.disadvantageOn !== undefined;
  const poolSuccessOn = (poolModes && mode === 'advantage' ? pool?.advantageOn : poolModes && mode === 'disadvantage' ? pool?.disadvantageOn : undefined) ?? pool?.successOn ?? 0;
  const [actionDie, setActionDie] = useState(pool?.actionDice[0] ?? '');
  const poolCountId = useId();
  const actionDieId = useId();
  const last = rolls[0];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function rollFormula(text: string): boolean {
    const terms = parseFormula(text);
    if (!terms) return false;
    const useMode = mode && advantageSides && canApplyAdvantage(terms, advantageSides) ? mode : undefined;
    const result: RollResult = rollTerms(formatFormula(terms, i18n.language), terms, cryptoDie, useMode);
    if (useMode) setMode(null);
    const { min, max } = range(terms);
    present(result, min, max);
    return true;
  }

  function rollThePool() {
    if (!pool) return;
    const poolSides = dieSides(pool.poolDie) ?? 6;
    const count = poolDiceCount(Number.parseInt(poolCount, 10) || 1, actionDie, pool.replacing);
    const result = rollPool(count, poolSides, poolSuccessOn, actionDie ? dieSides(actionDie) : undefined, cryptoDie);
    present(poolModes && mode ? { ...result, mode } : result, 0, count);
    setMode(null);
  }

  function present(result: RollResult, min: number, max: number) {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (prefersReducedMotion()) {
      setRolling(null);
      addRoll(result);
      return;
    }
    // Short animation (about 0.6 s): random numbers in the formula's range, then the result.
    setRolling(scramble(min, max));
    for (let at = FRAME_MS; at < ANIMATION_MS; at += FRAME_MS) {
      timers.current.push(setTimeout(() => setRolling(scramble(min, max)), at));
    }
    timers.current.push(
      setTimeout(() => {
        setRolling(null);
        addRoll(result);
      }, ANIMATION_MS),
    );
  }

  const describe = (r: RollResult) => {
    if (r.resultText !== undefined) return r.resultText;
    const parts = [describeRoll(r)];
    if (r.mode) parts.push(t(r.mode === 'advantage' ? 'dice.withAdvantage' : 'dice.withDisadvantage'));
    if (r.pool) parts.push(t('dice.successes', { count: r.total }));
    return parts.join(' · ');
  };

  return (
    <section className={inline ? 'dice-bar dice-bar--inline' : `dice-bar panel${compact ? ' dice-bar--compact' : ''}${pool ? ' dice-bar--pool' : ''}`} aria-label={t('dice.bar')}>
      {lead}
      {/* Compact: systems with a dice pool roll the pool, the single dice stay on the dice tab. */}
      {!(compact && pool) && (
        <div className="row dice-bar__quick" role="group" aria-label={t('dice.quick')}>
          {quick.map((die) => (
            <button key={die} type="button" className="button" onClick={() => rollFormula(die)}>
              {localizeDie(die, i18n.language)}
            </button>
          ))}
        </div>
      )}
      {(advantageDie || poolModes) && (
        <div className="row dice-bar__mode" role="group" aria-label={advantageDie ? t('dice.modeGroup', { die: localizeDie(advantageDie, i18n.language) }) : t('dice.poolModeGroup')}>
          {(['advantage', 'disadvantage'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className="button button--small"
              aria-pressed={mode === m}
              onClick={() => setMode((current) => (current === m ? null : m))}
            >
              <Icon name={m === 'advantage' ? 'good' : 'bad'} /> {t(`dice.${m}`)}
            </button>
          ))}
        </div>
      )}
      {pool && (
        <form
          className="row dice-bar__pool"
          aria-label={t('dice.pool')}
          onSubmit={(event) => {
            event.preventDefault();
            rollThePool();
          }}
        >
          <label className="visually-hidden" htmlFor={poolCountId}>
            {t('dice.poolCount', { die: localizeDie(pool.poolDie, i18n.language) })}
          </label>
          <input
            id={poolCountId}
            className="input dice-bar__pool-count"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            value={poolCount}
            onChange={(event) => setPoolCount(event.target.value)}
          />
          <span aria-hidden="true">× {localizeDie(pool.poolDie, i18n.language)}</span>
          {pool.actionDice.length > 0 && (
            <>
              <label className="visually-hidden" htmlFor={actionDieId}>
                {t('dice.actionDie')}
              </label>
              <select id={actionDieId} className="select" value={actionDie} onChange={(event) => setActionDie(event.target.value)}>
                {pool.actionDice.map((d) => (
                  <option key={d} value={d}>
                    {pool.replacing?.includes(d)
                      ? t('dice.replacingDie', { die: localizeDie(d, i18n.language), pool: localizeDie(pool.poolDie, i18n.language) })
                      : `+ ${localizeDie(d, i18n.language)}`}
                  </option>
                ))}
                <option value="">{t('dice.noActionDie')}</option>
              </select>
            </>
          )}
          <button type="submit" className="button" title={t('dice.successOn', { value: poolSuccessOn })}>
            {t('dice.rollPool')}
          </button>
          <span className="muted small dice-bar__success-on">{t('dice.successOn', { value: poolSuccessOn })}</span>
        </form>
      )}
      {pool && (pickedStyle || pickedSkill) && (
        <p className="small dice-bar__pick" aria-live="polite">
          <strong>{[pickedStyle?.label, pickedSkill?.label].filter(Boolean).join(' + ')}</strong>
          {pickedSkill && pickedSkill.level > 0 && ` · ${t('dice.spread', { count: pickedSkill.level })}`}
        </p>
      )}
      {!compact && (
        <form
          className="dice-bar__formula"
          onSubmit={(event) => {
            event.preventDefault();
            if (rollFormula(formula)) setError(false);
            else setError(true);
          }}
        >
          <label className="visually-hidden" htmlFor={formulaId}>
            {t('dice.formula')}
          </label>
          <input
            id={formulaId}
            className="input"
            value={formula}
            placeholder={t('dice.formulaPlaceholder')}
            aria-invalid={error || undefined}
            aria-describedby={error ? `${formulaId}-error` : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setFormula(event.target.value);
              setError(false);
            }}
          />
          <button type="submit" className="button button--primary">
            {t('dice.roll')}
          </button>
        </form>
      )}
      <div className="dice-bar__result" aria-live="polite" aria-atomic="true">
        {rolling !== null ? (
          <span className="dice-bar__total dice-bar__total--rolling" aria-hidden="true">
            {rolling}
          </span>
        ) : error ? (
          <span id={`${formulaId}-error`} className="dice-bar__error small">
            {t('dice.invalid')}
          </span>
        ) : last ? (
          <>
            {last.resultText === undefined && <span className="dice-bar__total">{last.total}</span>}
            <span className="small dice-bar__last" title={last.resultText}>
              <span className="dice-bar__formula-text">{localizeDie(last.formula, i18n.language)}</span>{' '}
              <span className="muted">{describe(last)}</span>
            </span>
          </>
        ) : (
          <span className="muted small">{t('dice.noRolls')}</span>
        )}
      </div>
      {!compact && rolls.length > 1 && (
        <div className="dice-bar__history">
          <button
            type="button"
            className="button button--small"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((o) => !o)}
          >
            {t('dice.history', { count: rolls.length })}
          </button>
          {historyOpen && (
            <ol className="dice-bar__list panel" aria-label={t('dice.historyLabel')}>
              {rolls.map((r, index) => (
                <li key={`${r.at}-${index}`}>
                  {r.resultText === undefined && <strong>{r.total} </strong>}
                  <span className="small">{localizeDie(r.formula, i18n.language)}</span>{' '}
                  <span className="muted small">{describe(r)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      {(inline || compact) && profile?.dice.howTo && <DiceHowTo howTo={profile.dice.howTo} compact={compact} />}
      {generators && (
        <button type="button" className="button" onClick={() => useUi.getState().setGeneratorTab('loot')}>
          <Icon name="sparkles" /> {t('generators.open')}
        </button>
      )}
    </section>
  );
}
