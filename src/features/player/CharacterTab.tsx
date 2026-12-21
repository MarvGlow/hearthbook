import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockValueFor } from '../../core/model/blocks';
import { toRichText } from '../../core/links/richText';
import type { BlockValue } from '../../core/model/types';
import { getBlockDef, getTemplate, parseLevelKey } from '../../core/profiles/registry';
import type { BlockDef } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { BlockEditor } from '../entries/blocks/BlockEditor';
import { BlockView } from '../entries/blocks/BlockView';
import { DraftInput } from '../entries/blocks/DraftInput';
import { renameEntry, updateEntry } from '../entries/entryRepo';
import { LinkTextField } from '../entries/LinkTextField';
import { useClassLevelLabel } from '../entries/useClassLevelLabel';
import { ImageField } from '../media/ImageField';
import { PartyResources } from '../party/PartyResources';
import { ActionCards } from './ActionCards';
import { ActionTracker } from './ActionTracker';
import { changeCharacterResource, resourceBlocks } from './playerRepo';

/** SP1–SP4: resources, quick values and conditions on top, then the turn and the action cards, then the sheet. */
export function CharacterTab({ character }: { character: KnownEntry }) {
  const { t } = useTranslation();
  const { profile } = useCampaign();
  const template = getTemplate(profile, character.type);
  const conditionsDef = template?.blocks.find((b) => b.kind === 'conditions');
  const quickDefs = (template?.compact ?? [])
    .map((raw) => getBlockDef(template, parseLevelKey(raw).key))
    .filter((def): def is BlockDef => def?.kind === 'values');
  const setBlock = (key: string, value: BlockValue) => void updateEntry(character.id, { blocks: { [key]: value } });

  return (
    <div className="stack player__stack">
      <section className="panel stack" aria-label={t('player.status')}>
        {resourceBlocks(profile, character.type).map((def, index) => (
          <ResourceTracks key={def.key} character={character} def={def} hideEmpty={index > 0} />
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

      <CharacterSheet character={character} skip={conditionsDef?.key} />
    </div>
  );
}

/** SP2: one bar per resource with +/− and a field for larger amounts (damage, healing). */
function ResourceTracks({ character, def, hideEmpty }: { character: KnownEntry; def: BlockDef; hideEmpty: boolean }) {
  const lt = useLocalize();
  const value = blockValueFor(character.blocks, def);
  if (value.kind !== 'resources') return null;
  // Unused tracks (e.g. spell slots of levels the character does not have) stay out of the way;
  // the first block (hit points) always shows, so a new character can start there.
  const items = hideEmpty ? value.items.filter((i) => i.max !== 0 || i.current !== 0) : value.items;
  const labels = new Map((def.items ?? []).map((i) => [i.key, i]));
  return (
    <>
      {items.map((item) => {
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
}: {
  name: string;
  short: string;
  current: number;
  max: number;
  onChange: (amount: number) => void;
}) {
  const { t } = useTranslation();
  const amountId = useId();
  const [amount, setAmount] = useState('');
  const ratio = max > 0 ? current / max : 1;
  const level = ratio > 0.5 ? 'good' : ratio > 0.25 ? 'warn' : 'critical';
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
    </div>
  );
}

/** SP1, SP5: the rest of the sheet from the profile template, editable in place; inventory included. */
function CharacterSheet({ character, skip }: { character: KnownEntry; skip?: string }) {
  const { t } = useTranslation();
  const { campaign, profile } = useCampaign();
  const template = getTemplate(profile, character.type);
  const conditions = profile?.lists.conditions ?? [];
  const classLevel = useClassLevelLabel(profile);
  const setBlock = (key: string, value: BlockValue) => void updateEntry(character.id, { blocks: { [key]: value } });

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
      {(template?.full ?? []).map((raw) => {
        const def = getBlockDef(template, parseLevelKey(raw).key);
        if (!def || def.key === skip) return null;
        return (
          <BlockEditor
            key={def.key}
            def={def}
            value={blockValueFor(character.blocks, def)}
            conditions={conditions}
            onChange={(value) => setBlock(def.key, value)}
          />
        );
      })}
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
