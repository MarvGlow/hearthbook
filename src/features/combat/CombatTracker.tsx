import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Combat, Combatant, Scene } from '../../core/model/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { getTemplate, typeLabel } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { toastWithUndo } from '../../core/ui/toast';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { EntryCompact } from '../entries/EntryView';
import { EntryPicker } from '../sessions/EntryPicker';
import { statTexts } from '../table/quickStats';
import { openEntryFull } from '../table/openEntryFull';
import { isBroken } from '../../core/model/blocks';
import {
  addCombatant,
  changeResource,
  combatExtras,
  isDefeated,
  mainResource,
  nextTurn,
  removeCombatant,
  restoreCombatant,
  setActed,
  setConditionLevel,
  setOrder,
  setExtra,
  setResource,
  setTarget,
  sortCombatants,
  startCombat,
  canFight,
  type Translate,
} from './combat';
import { CombatHelpers } from '../helpers/registry';
import { changeCombat, endCombat, resumeCombat, saveCombat } from './combatRepo';
import { useSelectedCombatant } from './useCombatSelection';
import './combat.css';

function useTranslate(): Translate {
  const { t } = useTranslation();
  return (key, options) => t(key as never, options as never) as unknown as string;
}

/** T6: "Kampf starten" takes in the party (K1) and opens the tracker in the right column. */
export function StartCombatButton({ session, scene }: { session: SessionRecord; scene: Scene | undefined }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { entries, profile } = useCampaign();
  const setCombatantId = useUi((s) => s.setCombatantId);
  if (!scene) return null;
  return (
    <div className="stack">
      <button
        type="button"
        className="button button--primary"
        onClick={() => {
          const party = entries
            .filter((e) => e.type === 'player-character' && !e.archived)
            .sort((a, b) => a.name.localeCompare(b.name));
          const combat = startCombat(scene.id, party, profile, lt);
          setCombatantId(null);
          void saveCombat(session.id, combat);
        }}
      >
        {t('combat.start')}
      </button>
      <p className="muted small">{t('combat.startHint')}</p>
    </div>
  );
}

/** K1–K8: the running combat. Every change is saved in the session right away, never in the entries. */
export function CombatTracker({ session, combat, scene }: { session: SessionRecord; combat: Combat; scene: Scene | undefined }) {
  const { t } = useTranslation();
  const tr = useTranslate();
  const lt = useLocalize();
  const { profile, byId } = useCampaign();
  const setCombatantId = useUi((s) => s.setCombatantId);
  const hideCombatant = useUi((s) => s.hideCombatant);
  const focusCombatant = useUi((s) => s.focusCombatant);
  const titleId = useId();
  const turnLabel = lt(profile?.turnModel.label) || t('combat.sort');
  const active = combat.turnModel === 'free' ? undefined : combat.combatants[combat.activeIndex];
  const selected = useSelectedCombatant(combat);

  const change = (fn: (c: Combat) => Combat) => void changeCombat(session.id, fn);

  /** K3: a tap shows the combatant in the middle, a second tap hides it again. */
  function toggle(combatant: Combatant) {
    if (selected?.id === combatant.id) {
      hideCombatant();
      return;
    }
    setCombatantId(combatant.id);
    focusCombatant(combatant.id);
  }

  async function end() {
    setCombatantId(null);
    const ended = await endCombat(session.id, scene?.title ?? '', tr);
    if (ended) toastWithUndo(t('combat.ended'), t('common.undo'), () => void resumeCombat(session.id, ended));
  }

  function goNext() {
    const next = nextTurn(combat, tr);
    void saveCombat(session.id, next);
    const now = next.turnModel === 'free' ? undefined : next.combatants[next.activeIndex];
    if (now) setCombatantId(now.id);
  }

  const pinnedFoes = (scene?.pinnedEntryIds ?? [])
    .map((id) => byId.get(id))
    .filter((e): e is KnownEntry => e !== undefined && e.type !== 'player-character' && canFight(profile, e.type) && !e.archived);

  return (
    <section className="stack combat" aria-labelledby={titleId}>
      <div className="combat__head">
        <h2 id={titleId} className="label">
          {t('combat.title', { round: combat.round })}
        </h2>
        <button type="button" className="button button--primary" onClick={goNext} disabled={combat.combatants.length === 0}>
          {combat.turnModel === 'free' ? t('combat.newRound') : t('combat.nextTurn')}
        </button>
      </div>
      <p className="muted small">{t(`combat.hint.${combat.turnModel}`, { label: turnLabel })}</p>
      <div className="row">
        {combat.turnModel === 'initiative' && (
          <button type="button" className="button button--small" onClick={() => change(sortCombatants)}>
            {t('combat.sortLabel', { label: turnLabel })}
          </button>
        )}
        <button type="button" className="button button--small" onClick={() => void end()}>
          {t('combat.end')}
        </button>
      </div>

      {combat.combatants.length === 0 ? (
        <p className="muted small">{t('combat.empty')}</p>
      ) : (
        <ol className="combat__list">
          {combat.combatants.map((c) => (
            <CombatantRow
              key={c.id}
              combatant={c}
              combat={combat}
              turnLabel={turnLabel}
              isActive={active?.id === c.id}
              isSelected={selected?.id === c.id}
              onSelect={() => toggle(c)}
              onOrder={(value) => change((x) => setOrder(x, c.id, value))}
              onActed={(acted) => change((x) => setActed(x, c.id, acted))}
            />
          ))}
        </ol>
      )}

      <section className="stack combat__add" aria-label={t('combat.addFoes')}>
        <h3 className="label">{t('combat.addFoes')}</h3>
        {pinnedFoes.length > 0 && (
          <div className="row">
            {pinnedFoes.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="button button--small"
                aria-label={t('combat.addPinned', { name: entry.name })}
                onClick={() => change((x) => addCombatant(x, entry, profile, lt))}
              >
                + {entry.name}
              </button>
            ))}
          </div>
        )}
        <EntryPicker
          label={t('combat.searchLabel')}
          placeholder={t('combat.searchPlaceholder')}
          exclude={[]}
          accepts={(entry) =>
            canFight(profile, entry.type) &&
            // Player characters are in from the start and fight only once.
            (entry.type !== 'player-character' || !combat.combatants.some((c) => c.entryId === entry.id))
          }
          rank={(entry) => (entry.type === 'player-character' ? 1 : 0)}
          emptyHint={t('combat.searchEmpty')}
          onPick={(id) => {
            const entry = byId.get(id);
            if (entry) change((x) => addCombatant(x, entry, profile, lt));
          }}
        />
      </section>

      {combat.log.length > 0 && (
        <details className="combat__log">
          <summary className="small">{t('combat.logShow', { count: combat.log.length })}</summary>
          <ol className="plain-list small">
            {combat.log.map((item, index) => (
              <li key={index}>
                <span className="muted">{item.round}</span> {item.combatantName ? `${item.combatantName}: ` : ''}
                {item.text}
              </li>
            ))}
          </ol>
        </details>
      )}

      {scene && <CombatHelpers session={session} scene={scene} />}
    </section>
  );
}

/** K3, K4: the selected combatant in the middle of the table, its running values beside its entry. */
export function CombatantPanel({ session, combat }: { session: SessionRecord; combat: Combat }) {
  const { t, i18n } = useTranslation();
  const { profile, byId } = useCampaign();
  const selected = useSelectedCombatant(combat);
  const focusId = useUi((s) => s.combatantFocusId);
  const focusCombatant = useUi((s) => s.focusCombatant);
  const setCombatantId = useUi((s) => s.setCombatantId);
  const hideCombatant = useUi((s) => s.hideCombatant);
  const titleId = useId();
  if (!selected) return null;
  const entry = selected.entryId ? byId.get(selected.entryId) : undefined;
  const change = (fn: (c: Combat) => Combat) => void changeCombat(session.id, fn);

  function remove(combatant: Combatant) {
    const index = combat.combatants.findIndex((c) => c.id === combatant.id);
    const wasActive = combat.turnModel !== 'free' && index === combat.activeIndex;
    setCombatantId(null);
    change((x) => removeCombatant(x, combatant.id));
    toastWithUndo(t('combat.removed', { name: combatant.name }), t('common.undo'), () =>
      change((x) => restoreCombatant(x, combatant, index, wasActive)),
    );
  }

  return (
    <section className="entry-peek combat__panel" aria-labelledby={titleId}>
      <header className="entry-peek__head">
        <div>
          <h2 id={titleId} className="entry-peek__name">
            {selected.name}
          </h2>
          {entry && <span className="muted small">{typeLabel(profile, entry.type, i18n.language)}</span>}
        </div>
        <div className="row">
          {entry && (
            <button type="button" className="button button--small" onClick={() => openEntryFull(entry.id)}>
              {t('table.openFull')}
            </button>
          )}
          <button
            type="button"
            className="button button--small button--ghost"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={hideCombatant}
          >
            ✕
          </button>
        </div>
      </header>
      <div className="combat__columns">
        <SelectedCombatant
          key={selected.id}
          combatant={selected}
          combat={combat}
          wantFocus={focusId === selected.id}
          onFocused={() => focusCombatant(null)}
          onChange={change}
          onRemove={() => remove(selected)}
        />
        {entry && <EntryCompact entry={entry} />}
      </div>
    </section>
  );
}

/** Crosshair marking a combatant a monster has picked as its target. */
function TargetIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" />
      <path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

interface RowProps {
  combatant: Combatant;
  combat: Combat;
  turnLabel: string;
  isActive: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onOrder: (value: number | undefined) => void;
  onActed: (acted: boolean) => void;
}

function CombatantRow({ combatant: c, combat, turnLabel, isActive, isSelected, onSelect, onOrder, onActed }: RowProps) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile, byId } = useCampaign();
  const main = mainResource(c);
  const entry = c.entryId ? byId.get(c.entryId) : undefined;
  // Values from the entry the game master needs all the time, e.g. armor class.
  const stats = entry ? statTexts(entry, getTemplate(profile, entry.type), profile?.combat?.rowStats ?? [], lt) : [];
  const defeated = isDefeated(c);
  const extras = combatExtras(profile, c.side).map((x) => `${lt(x.label)} ${c.extra?.[x.key] ?? x.min}`);
  const target = c.targetId ? combat.combatants.find((x) => x.id === c.targetId) : undefined;
  // Foes that have this combatant in their sights this round.
  const hunters = combat.combatants.filter((x) => x.targetId === c.id);
  const broken = c.resources.filter((r) => r.part && isBroken(r)).map((r) => t('combat.partBroken', { label: r.label }));
  const ratio = main && main.max > 0 ? main.current / main.max : 1;
  const defs = new Map((profile?.lists.conditions ?? []).map((d) => [d.key, d]));
  const conditionNames = c.conditions.map((x) => {
    const def = defs.get(x.key);
    return `${def ? lt(def.label) : x.key}${def?.maxLevel ? ` ${x.level}` : ''}`;
  });

  const state = defeated ? (c.side === 'foe' ? t('combat.defeated') : t('combat.down')) : undefined;

  return (
    <li
      className={`combatant${isActive ? ' combatant--active' : ''}${isSelected ? ' combatant--selected' : ''}${defeated ? ' combatant--defeated' : ''}`}
      aria-current={isActive ? 'step' : undefined}
    >
      {combat.turnModel === 'initiative' && (
        <DraftInput
          className="input combatant__order"
          type="number"
          inputMode="numeric"
          aria-label={t('combat.orderLabel', { label: turnLabel, name: c.name })}
          value={c.order === undefined ? '' : String(c.order)}
          onCommit={(value) => {
            const n = Number.parseInt(value, 10);
            onOrder(Number.isFinite(n) ? n : undefined);
          }}
        />
      )}
      {combat.turnModel === 'fixed' && <span className="combatant__order combatant__order--fixed">{c.order ?? '–'}</span>}
      {combat.turnModel === 'free' && (
        <label className="combatant__acted">
          <input type="checkbox" checked={!!c.acted} onChange={(event) => onActed(event.target.checked)} />
          <span className="visually-hidden">{t('combat.acted', { name: c.name })}</span>
        </label>
      )}
      <button type="button" className="combatant__select" aria-pressed={isSelected} aria-label={t('combat.select', { name: c.name })} onClick={onSelect}>
        <span className="combatant__line">
          <span className="combatant__name">{c.name}</span>
          {hunters.length > 0 && (
            <span className="combatant__target" title={t('combat.targetedBy', { names: hunters.map((h) => h.name).join(', ') })}>
              <TargetIcon />
              <span className="visually-hidden">{t('combat.targetedBy', { names: hunters.map((h) => h.name).join(', ') })}</span>
            </span>
          )}
          {stats.length > 0 && <span className="small muted combatant__stats">{stats.join(' · ')}</span>}
          {main && (
            <span className="small combatant__hp">
              {main.max > 0 ? `${main.current} / ${main.max}` : main.current} {main.label}
            </span>
          )}
        </span>
        {main && main.max > 0 && (
          <span className="combatant__bar" aria-hidden="true">
            <span
              className={`combatant__fill combatant__fill--${ratio > 0.5 ? 'good' : ratio > 0.25 ? 'warn' : 'critical'}`}
              style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }}
            />
          </span>
        )}
        {(isActive || state || conditionNames.length > 0 || extras.length > 0 || target || broken.length > 0) && (
          <span className="small combatant__tags">
            {[
              isActive ? t('combat.actingNow') : '',
              state ?? '',
              ...extras,
              target ? t('combat.targetShort', { name: target.name }) : '',
              ...broken,
              conditionNames.join(', '),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
      </button>
    </li>
  );
}

interface SelectedProps {
  combatant: Combatant;
  combat: Combat;
  wantFocus: boolean;
  onFocused: () => void;
  onChange: (fn: (c: Combat) => Combat) => void;
  onRemove: () => void;
}

/** K4: damage, healing and conditions of the selected combatant, each in at most two clicks. */
function SelectedCombatant({ combatant: c, combat, wantFocus, onFocused, onChange, onRemove }: SelectedProps) {
  const { t } = useTranslation();
  const tr = useTranslate();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const amountRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState('');
  const [resourceKey, setResourceKey] = useState(mainResource(c)?.key ?? c.resources[0]?.key);
  const extras = combatExtras(profile, c.side);
  const targetDef = c.side === 'foe' ? profile?.combat?.target : undefined;
  const targets = combat.combatants.filter((x) => x.side === 'party');
  const brokenParts = c.resources.filter((r) => r.part && isBroken(r));
  const resource = c.resources.find((r) => r.key === resourceKey) ?? c.resources[0];
  const conditionDefs = profile?.lists.conditions ?? [];
  const defs = new Map(conditionDefs.map((d) => [d.key, d]));

  useEffect(() => {
    if (!wantFocus) return;
    amountRef.current?.focus();
    onFocused();
  }, [wantFocus, onFocused]);

  function apply(sign: -1 | 1) {
    const n = Number.parseInt(amount, 10);
    if (!resource || !Number.isFinite(n) || n <= 0) {
      amountRef.current?.focus();
      return;
    }
    onChange((x) => changeResource(x, c.id, resource.key, sign * n, tr));
    setAmount('');
  }

  return (
    <div className="stack combat__selected">
      {c.resources.length === 0 ? (
        <p className="muted small">{t('combat.noResources')}</p>
      ) : (
        <>
          {c.resources.length > 1 && (
            <div className="row" role="group" aria-label={t('combat.resourceChoice')}>
              {c.resources.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className="button button--small"
                  aria-pressed={r.key === resource?.key}
                  onClick={() => setResourceKey(r.key)}
                >
                  {r.label} {r.max > 0 ? `${r.current}/${r.max}` : r.current}
                </button>
              ))}
            </div>
          )}
          <form
            className="combat__amount"
            onSubmit={(event) => {
              event.preventDefault();
              apply(-1);
            }}
          >
            <input
              ref={amountRef}
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              value={amount}
              placeholder={t('combat.amountPlaceholder')}
              aria-label={t('combat.amount', { name: c.name })}
              onChange={(event) => setAmount(event.target.value)}
            />
            <button type="submit" className="button combat__damage">
              − {t('combat.damage')}
            </button>
            <button type="button" className="button combat__heal" onClick={() => apply(1)}>
              + {t('combat.heal')}
            </button>
          </form>
          {resource && (
            <div className="row combat__resource">
              <label className="combat__field">
                <span className="small muted">{t('combat.current', { label: resource.label })}</span>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={resource.current}
                  onChange={(event) => {
                    const n = Number.parseInt(event.target.value, 10);
                    if (Number.isFinite(n)) onChange((x) => setResource(x, c.id, resource.key, { current: n }));
                  }}
                />
              </label>
              <label className="combat__field">
                <span className="small muted">{t('combat.max', { label: resource.label })}</span>
                <input
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={resource.max}
                  onChange={(event) => {
                    const n = Number.parseInt(event.target.value, 10);
                    if (Number.isFinite(n)) onChange((x) => setResource(x, c.id, resource.key, { max: n }));
                  }}
                />
              </label>
            </div>
          )}
        </>
      )}

      {brokenParts.map((r) => (
        <p key={r.key} className="block__broken small">
          <strong>{t('combat.partBroken', { label: r.label })}</strong>
          {r.brokenText ? `: ${r.brokenText}` : ''}
        </p>
      ))}

      {extras.map((x) => {
        const label = lt(x.label);
        const value = c.extra?.[x.key] ?? x.min;
        const set = (n: number) => onChange((y) => setExtra(y, c.id, x, n, tr, label));
        return (
          <div key={x.key} className="row combat__extra" role="group" aria-label={label}>
            <span className="label">{label}</span>
            <button type="button" className="button button--small" aria-label={t('combat.extraDown', { label })} disabled={value <= x.min} onClick={() => set(value - 1)}>
              −
            </button>
            <span className="combat__extra-value" aria-live="polite">
              {value}
            </span>
            <button type="button" className="button button--small" aria-label={t('combat.extraUp', { label })} disabled={value >= x.max} onClick={() => set(value + 1)}>
              +
            </button>
          </div>
        );
      })}

      {targetDef && (
        <label className="field">
          <span className="label">{lt(targetDef.label)}</span>
          <select
            className="select"
            value={c.targetId ?? ''}
            onChange={(event) => {
              // Read the value now: the controlled select resets before the change is saved.
              const targetId = event.target.value || undefined;
              onChange((y) => setTarget(y, c.id, targetId, tr));
            }}
          >
            <option value="">{t('combat.noTarget')}</option>
            {targets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="stack combat__conditions">
        <span className="label">{t('combat.conditions')}</span>
        {c.conditions.length > 0 && (
          <ul className="combat__chips">
            {c.conditions.map((x) => {
              const def = defs.get(x.key);
              const label = def ? lt(def.label) : x.key;
              const set = (level: number) => onChange((y) => setConditionLevel(y, c.id, x.key, level, label, tr, def?.maxLevel));
              return (
                <li key={x.key} className="condition-chip" title={def ? lt(def.short) : undefined}>
                  <span className="condition-chip__label">
                    {label}
                    {def?.maxLevel ? ` ${x.level}` : ''}
                  </span>
                  {def?.maxLevel && (
                    <>
                      <button type="button" className="condition-chip__button" aria-label={t('combat.levelDown', { label })} onClick={() => set(x.level - 1)}>
                        −
                      </button>
                      <button
                        type="button"
                        className="condition-chip__button"
                        aria-label={t('combat.levelUp', { label })}
                        disabled={x.level >= def.maxLevel}
                        onClick={() => set(x.level + 1)}
                      >
                        +
                      </button>
                    </>
                  )}
                  <button type="button" className="condition-chip__button" aria-label={t('combat.removeCondition', { label })} onClick={() => set(0)}>
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <select
          className="select"
          aria-label={t('combat.addConditionLabel', { name: c.name })}
          value=""
          onChange={(event) => {
            const def = defs.get(event.target.value);
            if (def) onChange((y) => setConditionLevel(y, c.id, def.key, 1, lt(def.label), tr, def.maxLevel));
          }}
        >
          <option value="">{t('combat.addCondition')}</option>
          {conditionDefs
            .filter((d) => !c.conditions.some((x) => x.key === d.key))
            .map((d) => (
              <option key={d.key} value={d.key}>
                {lt(d.label)}
              </option>
            ))}
        </select>
      </div>

      <button type="button" className="button button--small button--ghost combat__remove" onClick={onRemove}>
        {t('combat.remove')}
      </button>
    </div>
  );
}
