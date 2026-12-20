import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cryptoDie, describeRoll, formatFormula, localizeDie, parseFormula, range, rollTerms, type RollResult } from '../../core/dice/dice';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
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

/** T5, W1, W2, W4, W5: bar at the bottom of "Am Tisch" with quick dice, formulas and the last rolls. */
export function DiceBar() {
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
  const last = rolls[0];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function rollFormula(text: string): boolean {
    const terms = parseFormula(text);
    if (!terms) return false;
    const result: RollResult = rollTerms(formatFormula(terms, i18n.language), terms, cryptoDie);
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (prefersReducedMotion()) {
      setRolling(null);
      addRoll(result);
      return true;
    }
    // Short animation (about 0.6 s): random numbers in the formula's range, then the result.
    const { min, max } = range(terms);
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
    return true;
  }

  return (
    <section className="dice-bar panel" aria-label={t('dice.bar')}>
      <div className="row dice-bar__quick" role="group" aria-label={t('dice.quick')}>
        {quick.map((die) => (
          <button key={die} type="button" className="button" onClick={() => rollFormula(die)}>
            {localizeDie(die, i18n.language)}
          </button>
        ))}
      </div>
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
      <div className="dice-bar__result" aria-live="polite" aria-atomic="true">
        {rolling !== null ? (
          <span className="dice-bar__total dice-bar__total--rolling" aria-hidden="true">
            {rolling}
          </span>
        ) : last ? (
          <>
            <span className="dice-bar__total">{last.total}</span>
            <span className="small">
              <span className="dice-bar__formula-text">{localizeDie(last.formula, i18n.language)}</span>{' '}
              <span className="muted">{describeRoll(last)}</span>
            </span>
          </>
        ) : (
          <span className="muted small">{t('dice.noRolls')}</span>
        )}
        {error && (
          <span id={`${formulaId}-error`} className="dice-bar__error small">
            {t('dice.invalid')}
          </span>
        )}
      </div>
      {rolls.length > 1 && (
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
                  <strong>{r.total}</strong> <span className="small">{localizeDie(r.formula, i18n.language)}</span>{' '}
                  <span className="muted small">{describeRoll(r)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
