import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { blockValueFor, isBlockEmpty } from '../../core/model/blocks';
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
import { ImageField } from '../media/ImageField';
import { PartyResources } from '../party/PartyResources';
import { ActionCards } from './ActionCards';
import { ActionTracker } from './ActionTracker';
import { changeCharacterResource, resourceBlocks, setCharacterMaximum } from './playerRepo';
import { useFolds } from './useFolds';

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

/** SP2–SP4: resources, quick values and conditions on top, then the turn, the action cards and what the character can do. */
function PlayView({ character }: { character: KnownEntry }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const template = getTemplate(profile, character.type);
  const conditionsDef = template?.blocks.find((b) => b.kind === 'conditions');
  const quickDefs = (template?.compact ?? [])
    .map((raw) => getBlockDef(template, parseLevelKey(raw).key))
    .filter((def): def is BlockDef => def?.kind === 'values');
  const abilities = (template?.full ?? [])
    .map((raw) => getBlockDef(template, parseLevelKey(raw).key))
    .filter((def): def is BlockDef => def?.kind === 'abilities')
    .filter((def) => !!def.common?.length || !isBlockEmpty(blockValueFor(character.blocks, def)));
  const folds = useFolds(character.id, []);
  const setBlock = (key: string, value: BlockValue) => void updateEntry(character.id, { blocks: { [key]: value } });

  return (
    <>
      <section className="panel stack" aria-label={t('player.status')}>
        {resourceBlocks(profile, character.type).map((def, index) => (
          <ResourceTracks key={def.key} character={character} def={def} main={index === 0} />
        ))}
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

      <ActionTracker />
      <ActionCards />

      {abilities.length > 0 && (
        <section className="panel stack" aria-labelledby="abilities-title">
          <h2 id="abilities-title" className="visually-hidden">
            {t('player.abilities')}
          </h2>
          {abilities.map((def) => {
            const label = lt(def.label);
            const fold = folds.fold(`play:${def.key}`);
            return (
              <section key={def.key} className="block" aria-label={label}>
                <FoldHeading label={label} fold={fold} />
                {fold.open && <BlockView def={def} value={blockValueFor(character.blocks, def)} conditions={[]} hideLabel />}
              </section>
            );
          })}
        </section>
      )}
    </>
  );
}

/** SP2: one bar per resource with +/− and a field for larger amounts (damage, healing). */
function ResourceTracks({ character, def, main }: { character: KnownEntry; def: BlockDef; main: boolean }) {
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
        const short = itemDef ? lt(itemDef.short ?? itemDef.label) : name;
        return (
          <ResourceTrack
            key={item.key}
            name={name}
            short={short}
            current={item.current}
            max={item.max}
            onChange={(amount) => void changeCharacterResource(character, def, item.key, amount)}
            // Only the first one (hit points): temporary hit points, for example, never have a maximum.
            onMax={main && index === 0 ? (max) => void setCharacterMaximum(character, def, item.key, max) : undefined}
          />
        );
      })}
    </>
  );
}

function ResourceTrack({
  name,
  short,
  current,
  max,
  onChange,
  onMax,
}: {
  name: string;
  short: string;
  current: number;
  max: number;
  onChange: (amount: number) => void;
  /** Offers to enter the maximum here as long as there is none. */
  onMax?: (max: number) => void;
}) {
  const { t } = useTranslation();
  const amountId = useId();
  const [amount, setAmount] = useState('');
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
  };

  return (
    <div className="resource">
      <div className="resource__head">
        <span className="label">{name}</span>
        <span className="resource__value" aria-live="polite">
          {max > 0 ? `${current} / ${max}` : current}
        </span>
      </div>
      {max > 0 && (
        <span className="resource__bar" aria-hidden="true">
          <span
            className={`resource__fill resource__fill--${level}`}
            style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }}
          />
        </span>
      )}
      {onMax && max === 0 && <MaximumForm name={name} onMax={onMax} />}
      {!missing && (
        <div className="row resource__buttons">
          <button type="button" className="button" onClick={() => onChange(-1)} aria-label={t('player.minusOne', { name })}>
            −1 {short}
          </button>
          <button type="button" className="button" onClick={() => onChange(1)} aria-label={t('player.plusOne', { name })}>
            +1 {short}
          </button>
          <form
            className="row resource__amount"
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
              onChange={(event) => setAmount(event.target.value)}
            />
            <button type="submit" className="button" disabled={!valid}>
              {t('player.subtract')}
            </button>
            <button type="button" className="button" disabled={!valid} onClick={() => apply(1)}>
              {t('player.add')}
            </button>
          </form>
        </div>
      )}
    </div>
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
      <div className="player-sheet__blocks">
        {defs.map((def) => (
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
