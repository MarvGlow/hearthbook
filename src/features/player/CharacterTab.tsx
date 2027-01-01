import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { localizeDie } from '../../core/dice/dice';
import { blockValueFor, formatModifier, isBlockEmpty, isBroken } from '../../core/model/blocks';
import { toRichText } from '../../core/links/richText';
import type { BlockValue } from '../../core/model/types';
import { getBlockDef, getTemplate, parseLevelKey } from '../../core/profiles/registry';
import type { BlockDef } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { CHARACTER_VIEWS, useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DiceBar } from '../dice/DiceBar';
import { BlockEditor } from '../entries/blocks/BlockEditor';
import { BlockView } from '../entries/blocks/BlockView';
import { DraftInput } from '../entries/blocks/DraftInput';
import { FoldHeading } from '../entries/blocks/FoldHeading';
import { renameEntry, updateEntry } from '../entries/entryRepo';
import { LinkTextField } from '../entries/LinkTextField';
import { useClassLevelLabel } from '../entries/useClassLevelLabel';
import { itemTitle } from '../entries/blocks/itemTitle';
import { GlossaryText } from '../glossary/GlossaryText';
import { ImageField } from '../media/ImageField';
import { PartyResources } from '../party/PartyResources';
import { ActionCards } from './ActionCards';
import { ActionTracker } from './ActionTracker';
import { changeCharacterResource, resourceBlocks, setCharacterMaximum } from './playerRepo';
import { useFolds } from './useFolds';
import { usePlayerWide } from './usePlayerWide';
import { useTurn } from './useTurn';

/** The own character in two views: "Spielen" for the table, "Bogen" to fill in and look up; dice below both (SP6). */
export function CharacterTab({ character }: { character: KnownEntry }) {
  const { t } = useTranslation();
  const view = useUi((s) => s.characterView);
  const setView = useUi((s) => s.setCharacterView);
  return (
    <div className="stack player__stack">
      <div className="player__views" role="group" aria-label={t('player.views')}>
        {CHARACTER_VIEWS.map((key) => (
          <button key={key} type="button" className="button" aria-pressed={view === key} onClick={() => setView(key)}>
            <Icon name={key === 'play' ? 'play' : 'character'} /> {t(`player.view.${key}`)}
          </button>
        ))}
      </div>
      {view === 'play' ? <PlayView character={character} /> : <CharacterSheet key={character.id} character={character} />}
      <DiceBar compact />
    </div>
  );
}

/**
 * SP2–SP4: resources, quick values and conditions, then the turn with its cards and values, then what the
 * character can do. Below each other, or side by side where there is room.
 */
function PlayView({ character }: { character: KnownEntry }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const turn = useTurn();
  const template = getTemplate(profile, character.type);
  const conditionsDef = template?.blocks.find((b) => b.kind === 'conditions');
  const blockDefs = (raws: string[] | undefined) =>
    (raws ?? []).map((raw) => getBlockDef(template, parseLevelKey(raw).key)).filter((def): def is BlockDef => def !== undefined);
  const quickDefs = blockDefs(template?.compact).filter((def) => def.kind === 'values' && !def.inPlay);
  const filled = (def: BlockDef) => !!def.common?.length || !isBlockEmpty(blockValueFor(character.blocks, def));
  const abilities = blockDefs(template?.full).filter((def) => def.kind === 'abilities' && filled(def));
  const values = blockDefs(template?.full).filter((def) => def.inPlay && filled(def));
  // Long lists (Cthulhu has 46 skills) start closed.
  const folds = useFolds(
    character.id,
    [],
    values.filter((def) => (def.items?.length ?? 0) > 12).map((def) => `play:${def.key}`),
  );
  const setBlock = (key: string, value: BlockValue) => void updateEntry(character.id, { blocks: { [key]: value } });

  return (
    <div className="play-grid">
      <div className="play-grid__column play-grid__status">
        <section className="panel stack" aria-label={t('player.status')}>
          <div className="resource-tiles">
            {resourceBlocks(profile, character.type).map((def, index) => (
              <ResourceTracks key={def.key} character={character} def={def} main={index === 0} />
            ))}
          </div>
          {quickDefs.length > 0 && (
            <div className="row">
              {quickDefs.map((def) => (
                <BlockView key={def.key} def={def} value={blockValueFor(character.blocks, def)} conditions={[]} />
              ))}
            </div>
          )}
          <PartyResources />
          {conditionsDef && (
            <BlockEditor
              def={conditionsDef}
              value={blockValueFor(character.blocks, conditionsDef)}
              conditions={profile?.lists.conditions ?? []}
              onChange={(value) => setBlock(conditionsDef.key, value)}
            />
          )}
        </section>
      </div>

      <div className="play-grid__column play-grid__turn">
        <ActionTracker turn={turn} />
        <ActionCards character={character} turn={turn} />
        {values.length > 0 && (
          <section className="panel stack" aria-label={t('player.values')}>
            {values.map((def) => {
              const label = lt(def.label);
              const fold = folds.fold(`play:${def.key}`);
              return (
                <section key={def.key} className="block" aria-label={label}>
                  <FoldHeading label={label} fold={fold} />
                  {fold.open && <ValueTiles def={def} character={character} />}
                </section>
              );
            })}
          </section>
        )}
      </div>

      {abilities.length > 0 && (
        <div className="play-grid__column play-grid__abilities">
          <h2 className="visually-hidden">{t('player.abilities')}</h2>
          {abilities.map((def) => {
            const label = lt(def.label);
            const fold = folds.fold(`play:${def.key}`);
            return (
              <section key={def.key} className="panel block" aria-label={label}>
                <FoldHeading label={label} fold={fold} />
                {fold.open && <BlockView def={def} value={blockValueFor(character.blocks, def)} conditions={[]} hideLabel cards />}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** SP2: one tile per resource with − and +; the first one also has a field for larger amounts (damage, healing). */
function ResourceTracks({ character, def, main }: { character: KnownEntry; def: BlockDef; main: boolean }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const value = blockValueFor(character.blocks, def);
  if (value.kind !== 'resources') return null;
  // Unused tracks (e.g. spell slots of levels the character does not have) stay out of the way;
  // the first block (hit points) always shows, so a new character can start there.
  const items = main ? value.items : value.items.filter((i) => i.max !== 0 || i.current !== 0);
  const labels = new Map((def.items ?? []).map((i) => [i.key, i]));
  return (
    <>
      {items.map((item, index) => {
        const itemDef = labels.get(item.key);
        const name = itemDef ? lt(itemDef.label) : item.label || lt(def.label);
        const broken = !!def.brokenText && isBroken(item);
        const text = broken ? item.brokenText : def.itemText ? item.text : undefined;
        const first = main && index === 0;
        return (
          <ResourceTrack
            key={item.key}
            name={name}
            current={item.current}
            max={item.max}
            large={first}
            note={
              text?.trim() || broken ? (
                <p className={`small ${broken ? 'block__broken' : 'resource__text'}`}>
                  {broken && <strong>{t('blocks.broken')}{text?.trim() ? ': ' : ''}</strong>}
                  {text && <GlossaryText text={text} rules />}
                </p>
              ) : undefined
            }
            onChange={(amount) => void changeCharacterResource(character, def, item.key, amount)}
            // Only the first one (hit points): temporary hit points, for example, never have a maximum.
            onMax={first ? (max) => void setCharacterMaximum(character, def, item.key, max) : undefined}
          />
        );
      })}
    </>
  );
}

function ResourceTrack({
  name,
  current,
  max,
  large,
  note,
  onChange,
  onMax,
}: {
  name: string;
  current: number;
  max: number;
  /** Over the full width, with the field for amounts always open. */
  large: boolean;
  note?: ReactNode;
  onChange: (amount: number) => void;
  /** Offers to enter the maximum here as long as there is none. */
  onMax?: (max: number) => void;
}) {
  const { t } = useTranslation();
  const amountId = useId();
  const [amount, setAmount] = useState('');
  const [entering, setEntering] = useState(false);
  const ratio = max > 0 ? current / max : 1;
  const level = ratio > 0.5 ? 'good' : ratio > 0.25 ? 'warn' : 'critical';
  // Nothing to add or subtract before the maximum is known.
  const missing = onMax !== undefined && max === 0 && current === 0;
  const parsed = Math.abs(Number.parseInt(amount, 10));
  const valid = Number.isFinite(parsed) && parsed > 0;
  const apply = (sign: 1 | -1) => {
    if (!valid) return;
    onChange(sign * parsed);
    setAmount('');
    setEntering(false);
  };
  const value = max > 0 ? `${current} / ${max}` : String(current);

  return (
    <div className={`resource${large ? ' resource--large' : ''}`} role="group" aria-label={name}>
      <span className="resource__name">{name}</span>
      {onMax && max === 0 && <MaximumForm name={name} onMax={onMax} />}
      {!missing && (
        <>
          <div className="resource__control">
            <button type="button" className="button resource__step" onClick={() => onChange(-1)} disabled={current <= 0} aria-label={t('player.minusOne', { name })}>
              −
            </button>
            {large ? (
              <span className="resource__value" aria-live="polite">
                {value}
              </span>
            ) : (
              <button
                type="button"
                className="resource__value resource__value--button"
                aria-expanded={entering}
                aria-label={t('player.enterAmount', { name, value })}
                title={t('player.enterAmountHint')}
                onClick={() => setEntering(!entering)}
              >
                {value}
              </button>
            )}
            <button
              type="button"
              className="button resource__step"
              onClick={() => onChange(1)}
              disabled={max > 0 && current >= max}
              aria-label={t('player.plusOne', { name })}
            >
              +
            </button>
          </div>
          {max > 0 && (
            <span className="resource__bar" aria-hidden="true">
              <span
                className={`resource__fill resource__fill--${level}`}
                style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }}
              />
            </span>
          )}
          {(large || entering) && (
            <form
              className="resource__amount"
              onSubmit={(event) => {
                event.preventDefault();
                apply(-1);
              }}
            >
              <label className="visually-hidden" htmlFor={amountId}>
                {t('player.amount', { name })}
              </label>
              <input
                id={amountId}
                className="input resource__amount-input"
                type="number"
                inputMode="numeric"
                min={1}
                placeholder={t('player.amountPlaceholder')}
                value={amount}
                autoFocus={!large}
                onChange={(event) => setAmount(event.target.value)}
              />
              <button type="submit" className="button" disabled={!valid}>
                {t('player.subtract')}
              </button>
              <button type="button" className="button" disabled={!valid} onClick={() => apply(1)}>
                {t('player.add')}
              </button>
            </form>
          )}
        </>
      )}
      {note}
    </div>
  );
}

/**
 * Values to look up during play. Where the system rolls a dice pool from them (Wilderfeast: style and skill),
 * tapping one gets the dice ready.
 */
function ValueTiles({ def, character }: { def: BlockDef; character: KnownEntry }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const pick = useUi((s) => s.poolPick);
  const pickPool = useUi((s) => s.pickPool);
  const pool = profile?.dice.pool;
  const part = pool?.countBlock === def.key ? 'style' : pool?.bonusBlock === def.key ? 'skill' : undefined;
  const value = blockValueFor(character.blocks, def);
  if (value.kind !== 'values') return null;
  const stored = new Map(value.items.map((i) => [i.key, i]));
  const shown = (def.items ?? []).flatMap((itemDef) => {
    const raw = String(stored.get(itemDef.key)?.value ?? '').trim();
    return raw || part ? [{ itemDef, raw }] : [];
  });
  const free = value.items.filter((i) => i.label && !def.items?.some((d) => d.key === i.key));

  return (
    <>
      <div className={`value-tiles${shown.some(({ itemDef }) => lt(itemDef.short ?? itemDef.label).length > 7) ? ' value-tiles--wide' : ''}`}>
        {shown.map(({ itemDef, raw }) => {
          const level = Math.max(0, Number.parseInt(raw, 10) || 0);
          const name = lt(itemDef.short ?? itemDef.label);
          if (!part || !pool) {
            return (
              <span key={itemDef.key} className="value-tile" title={itemTitle(itemDef, lt)}>
                <span className="value-tile__name">{name}</span>
                <strong>{itemDef.format === 'modifier' ? formatModifier(raw) : raw}</strong>
              </span>
            );
          }
          const active = pick[part] === itemDef.key;
          return (
            <button
              key={itemDef.key}
              type="button"
              className={`value-tile value-tile--pick${level === 0 ? ' value-tile--none' : ''}`}
              aria-pressed={active}
              // Without a level in a style there are no dice to roll.
              disabled={part === 'style' && level === 0}
              onClick={() => {
                const { [part]: _old, ...rest } = pick;
                pickPool(active ? rest : { ...rest, [part]: itemDef.key }, part === 'style' && !active ? level : undefined);
              }}
            >
              <span className="value-tile__name">{lt(itemDef.label)}</span>
              <strong>{part === 'style' ? `${level} ${localizeDie(pool.poolDie, i18n.language)}` : formatModifier(level)}</strong>
            </button>
          );
        })}
        {free.map((item) => (
          <span key={item.key} className="value-tile">
            <span className="value-tile__name">{item.label}</span>
            <strong>{item.value}</strong>
          </span>
        ))}
      </div>
      {part === 'style' && <p className="muted small">{t('player.pickHint')}</p>}
    </>
  );
}

/** A new character starts at 0: the maximum is entered where it is missing, not only far down in the sheet. */
function MaximumForm({ name, onMax }: { name: string; onMax: (max: number) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const parsed = Number.parseInt(text, 10);
  const valid = Number.isFinite(parsed) && parsed > 0;
  return (
    <form
      className="row resource__max"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onMax(parsed);
      }}
    >
      <label htmlFor={id}>
        <span className="visually-hidden">{name}: </span>
        {t('player.enterMax')}
      </label>
      <input
        id={id}
        className="input resource__amount-input"
        type="number"
        inputMode="numeric"
        min={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="button button--primary" disabled={!valid}>
        {t('player.applyMax')}
      </button>
    </form>
  );
}

/** Where to split the sections into two columns of about the same length; empty ones are closed and short. */
function middle(defs: BlockDef[], emptyKeys: string[]): number {
  const weights = defs.map((def) => (emptyKeys.includes(def.key) ? 1 : 2 + (def.items?.length ?? 6) / 2));
  const half = weights.reduce((a, b) => a + b, 0) / 2;
  let sum = 0;
  return weights.findIndex((w) => (sum += w) >= half) + 1;
}

/** SP1, SP5: the whole sheet from the profile template, editable in place; inventory included. Sections fold. */
function CharacterSheet({ character }: { character: KnownEntry }) {
  const { t } = useTranslation();
  const { campaign, profile } = useCampaign();
  const template = getTemplate(profile, character.type);
  const conditions = profile?.lists.conditions ?? [];
  const classLevel = useClassLevelLabel(profile);
  const setBlock = (key: string, value: BlockValue) => void updateEntry(character.id, { blocks: { [key]: value } });
  const defs = (template?.full ?? [])
    .map((raw) => getBlockDef(template, parseLevelKey(raw).key))
    .filter((def): def is BlockDef => def !== undefined);
  const keys = defs.map((def) => def.key);
  const emptyKeys = defs.filter((def) => !def.common?.length && isBlockEmpty(blockValueFor(character.blocks, def))).map((def) => def.key);
  const folds = useFolds(character.id, emptyKeys);
  const allOpen = keys.every(folds.isOpen);
  const wide = usePlayerWide();
  // Fixed while the sheet is open, so nothing jumps between the columns.
  const [cut] = useState(() => middle(defs, emptyKeys));
  const columns = wide ? [defs.slice(0, cut), defs.slice(cut)] : [defs];

  return (
    <section className="panel stack" aria-labelledby="sheet-title">
      <h2 id="sheet-title" className="label">
        {t('player.sheet')}
      </h2>
      <div className="player-sheet__fields">
        <label className="field">
          <span className="label">{t('player.characterName')}</span>
          <DraftInput value={character.name} onCommit={(name) => void renameEntry(character.id, name)} />
        </label>
        <label className="field">
          <span className="label">{classLevel.label}</span>
          <DraftInput
            value={character.pc?.classLevel ?? ''}
            placeholder={classLevel.placeholder}
            onCommit={(classLevel) => void updateEntry(character.id, { pc: { classLevel } })}
          />
        </label>
        <label className="field">
          <span className="label">{t('entries.player')}</span>
          <DraftInput
            value={character.pc?.playerName ?? ''}
            placeholder={t('entries.playerPlaceholder')}
            onCommit={(playerName) => void updateEntry(character.id, { pc: { playerName } })}
          />
        </label>
      </div>
      <ImageField
        campaignId={campaign.id}
        image={character.image}
        alt={character.name}
        onChange={(image) => void updateEntry(character.id, { image })}
      />
      <div className="field">
        <span className="label">{t('entries.summary')}</span>
        <LinkTextField
          value={character.summary}
          label={t('entries.summary')}
          placeholder={t('entries.summaryPlaceholder')}
          multiline={false}
          selfId={character.id}
          onSave={(summary) => void updateEntry(character.id, { summary })}
        />
      </div>
      {defs.length > 0 && (
        <div className="player__section-head">
          <p className="muted small">{emptyKeys.length > 0 ? t('player.foldHint') : ''}</p>
          <button type="button" className="button button--small" onClick={() => folds.setAll(keys, !allOpen)}>
            {t(allOpen ? 'player.foldAll' : 'player.unfoldAll')}
          </button>
        </div>
      )}
      <div className="player-sheet__columns">
        {columns.map((column, index) => (
          <div key={index} className="player-sheet__blocks">
            {column.map((def) => (
              <BlockEditor
                key={def.key}
                def={def}
                value={blockValueFor(character.blocks, def)}
                conditions={conditions}
                fold={folds.fold(def.key)}
                onChange={(value) => setBlock(def.key, value)}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="field">
        <span className="label">{t('player.background')}</span>
        <LinkTextField
          value={character.body.text}
          label={t('player.background')}
          placeholder={t('player.backgroundPlaceholder')}
          selfId={character.id}
          onSave={(text) => void updateEntry(character.id, { body: toRichText(text) })}
        />
      </div>
    </section>
  );
}
