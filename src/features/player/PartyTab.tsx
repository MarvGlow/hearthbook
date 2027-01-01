import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { blockValueFor } from '../../core/model/blocks';
import { newId } from '../../core/model/ids';
import type { PartyProject } from '../../core/model/types';
import { getBlockDef, getTemplate } from '../../core/profiles/registry';
import type { PartyBaseDef } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { createEntry, updateEntry } from '../entries/entryRepo';
import { LinkText } from '../entries/LinkText';
import { LinkTextField } from '../entries/LinkTextField';
import { addProject, emptyPartyBase, updatePartyBase, updateProject } from '../party/partyBase';
import { PartyResources } from '../party/PartyResources';

/** The party at a glance (Wilderfeast: Rudel): who is there with which tool, the home, projects and what a break offers. */
export function PartyTab({ def }: { def: PartyBaseDef }) {
  return (
    <div className="stack player__stack player__columns">
      <div className="player__column">
        <Members def={def} />
        <Downtime def={def} />
      </div>
      <div className="player__column">
        <Home def={def} />
        <Projects def={def} />
      </div>
    </div>
  );
}

function Members({ def }: { def: PartyBaseDef }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile, entries } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const [adding, setAdding] = useState(false);
  const toolDef = getBlockDef(getTemplate(profile, 'player-character'), def.toolBlock);
  const others = entries
    .filter((e) => e.type === 'player-character' && !e.archived && e.id !== campaign.characterId)
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  const toolsOf = (entry: KnownEntry) => {
    const value = toolDef && blockValueFor(entry.blocks, toolDef);
    return value?.kind === 'resources' ? value.items.map((i) => i.label?.trim()).filter(Boolean).join(', ') : '';
  };

  return (
    <section className="panel stack" aria-labelledby="party-title">
      <div className="player__section-head">
        <h2 id="party-title" className="label">
          {lt(def.members)}
        </h2>
        <button type="button" className="button" aria-expanded={adding} onClick={() => setAdding(!adding)}>
          <Icon name="plus" /> {lt(def.addMember)}
        </button>
      </div>
      {adding && <MemberForm def={def} onDone={() => setAdding(false)} />}
      {others.length === 0 && !adding && <p className="empty-hint">{t('party.membersEmpty')}</p>}
      <ul className="player-list">
        {others.map((entry) => (
          <li key={entry.id}>
            <button type="button" className="button player-list__item" onClick={() => openEntry(entry.id)}>
              <span className="player-list__name">{entry.name}</span>
              <span className="muted small">
                {[entry.pc?.playerName, entry.pc?.classLevel].filter((x) => x?.trim()).join(' · ')}
              </span>
              {toolsOf(entry) && (
                <span className="small">
                  <Icon name="wrench" /> {toolsOf(entry)}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <PartyResources />
    </section>
  );
}

function MemberForm({ def, onDone }: { def: PartyBaseDef; onDone: () => void }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const [name, setName] = useState('');
  const [player, setPlayer] = useState('');
  const [tool, setTool] = useState('');

  async function submit() {
    if (!name.trim()) return;
    const entry = await createEntry(campaign.id, profile, { type: 'player-character', name });
    await updateEntry(entry.id, {
      pc: { playerName: player.trim() },
      ...(tool.trim()
        ? { blocks: { [def.toolBlock]: { kind: 'resources', items: [{ key: newId(), label: tool.trim(), current: 0, max: 0 }] } } }
        : {}),
    });
    onDone();
  }

  return (
    <form
      className="party-form"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label className="field">
        <span className="label">{t('entries.name')}</span>
        <input className="input" value={name} autoFocus onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field">
        <span className="label">{t('entries.player')}</span>
        <input className="input" value={player} onChange={(event) => setPlayer(event.target.value)} />
      </label>
      <label className="field">
        <span className="label">{lt(def.toolLabel)}</span>
        <input className="input" value={tool} onChange={(event) => setTool(event.target.value)} />
      </label>
      <button type="submit" className="button button--primary" disabled={!name.trim()}>
        {t('common.add')}
      </button>
    </form>
  );
}

function Home({ def }: { def: PartyBaseDef }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign } = useCampaign();
  const base = campaign.partyBase ?? emptyPartyBase();
  return (
    <section className="panel stack" aria-labelledby="base-title">
      <h2 id="base-title" className="label">
        {lt(def.base)}
      </h2>
      <label className="field">
        <span className="label">{t('entries.name')}</span>
        <DraftInput value={base.name} onCommit={(name) => void updatePartyBase(campaign.id, { name })} />
      </label>
      <div className="field">
        <span className="label">{t('party.baseText')}</span>
        <LinkTextField
          value={base.text}
          label={t('party.baseText')}
          placeholder={lt(def.baseHint)}
          onSave={(text) => void updatePartyBase(campaign.id, { text })}
        />
      </div>
      <div className="field">
        <span className="label">{t('party.extensions')}</span>
        <LinkTextField
          value={base.extensions}
          label={t('party.extensions')}
          placeholder={t('party.extensionsHint')}
          onSave={(extensions) => void updatePartyBase(campaign.id, { extensions })}
        />
      </div>
    </section>
  );
}

function Projects({ def }: { def: PartyBaseDef }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign } = useCampaign();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [showDone, setShowDone] = useState(false);
  const projects = campaign.partyBase?.projects ?? [];
  const running = projects.filter((p) => !p.done);
  const done = projects.filter((p) => p.done);

  return (
    <section className="panel stack" aria-labelledby="projects-title">
      <h2 id="projects-title" className="label">
        {t('party.projects')}
      </h2>
      <p className="muted small">{lt(def.projectHint)}</p>
      {running.map((project) => (
        <Project key={project.id} project={project} def={def} />
      ))}
      <form
        className="party-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          void addProject(campaign.id, name, Number.parseInt(target, 10) || 0);
          setName('');
          setTarget('');
        }}
      >
        <label className="field">
          <span className="label">{t('party.newProject')}</span>
          <input className="input" value={name} placeholder={t('party.projectPlaceholder')} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field party-form__number">
          <span className="label">{lt(def.targetLabel)}</span>
          <input className="input" type="number" inputMode="numeric" min={0} value={target} onChange={(event) => setTarget(event.target.value)} />
        </label>
        <button type="submit" className="button" disabled={!name.trim()}>
          {t('common.add')}
        </button>
      </form>
      {done.length > 0 && (
        <>
          <button type="button" className="button button--ghost button--small" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {t('party.projectsDone', { count: done.length })}
          </button>
          {showDone && done.map((project) => <Project key={project.id} project={project} def={def} />)}
        </>
      )}
    </section>
  );
}

function Project({ project, def }: { project: PartyProject; def: PartyBaseDef }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign } = useCampaign();
  const amountId = useId();
  const [amount, setAmount] = useState('');
  const parsed = Number.parseInt(amount, 10);
  const { name, progress, target, done } = project;
  const change = (patch: Partial<PartyProject> | null) => void updateProject(campaign.id, project.id, patch);
  const reached = target > 0 && progress >= target;

  return (
    <article className="project" aria-label={name}>
      <div className="project__head">
        <DraftInput className="input project__name" value={name} aria-label={t('party.projectName')} onCommit={(v) => v.trim() && change({ name: v.trim() })} />
        <label className="choice">
          <input type="checkbox" checked={done} onChange={(event) => change({ done: event.target.checked })} />
          <span>{t('party.done')}</span>
        </label>
        <button type="button" className="button button--small button--ghost" aria-label={t('party.removeProject', { name })} title={t('common.remove')} onClick={() => change(null)}>
          <Icon name="close" />
        </button>
      </div>
      <div className="project__progress">
        <strong aria-live="polite">{target > 0 ? `${progress} / ${target}` : progress}</strong>
        {target > 0 && (
          <span className="resource__bar" aria-hidden="true">
            <span className="resource__fill resource__fill--good" style={{ width: `${Math.min(1, progress / target) * 100}%` }} />
          </span>
        )}
      </div>
      {reached && !done && <p className="small project__reached">{t('party.targetReached')}</p>}
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          if (!Number.isFinite(parsed) || parsed === 0) return;
          change({ progress: progress + parsed });
          setAmount('');
        }}
      >
        <label className="visually-hidden" htmlFor={amountId}>
          {t('party.addProgress', { name })}
        </label>
        <input
          id={amountId}
          className="input resource__amount-input"
          type="number"
          inputMode="numeric"
          placeholder={t('party.progressPlaceholder')}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <button type="submit" className="button" disabled={!Number.isFinite(parsed) || parsed === 0}>
          {t('player.add')}
        </button>
        <label className="row small project__target">
          {lt(def.targetLabel)}
          <DraftInput
            className="input resource__amount-input"
            inputMode="numeric"
            value={target ? String(target) : ''}
            onCommit={(v) => change({ target: Number.parseInt(v, 10) || 0 })}
          />
        </label>
      </form>
      <LinkTextField value={project.note} label={t('party.projectNote', { name })} placeholder={t('party.projectNotePlaceholder')} onSave={(note) => change({ note })} />
    </article>
  );
}

function Downtime({ def }: { def: PartyBaseDef }) {
  const lt = useLocalize();
  const { label, start, optionsLabel, options } = def.downtime;
  return (
    <details className="panel downtime">
      <summary className="label">
        <Icon name="chevron-right" className="downtime__chevron" /> {lt(label)}
      </summary>
      <ul>
        {start.map((text) => (
          <li key={lt(text)}>
            <LinkText text={lt(text)} />
          </li>
        ))}
      </ul>
      <h3 className="label">{lt(optionsLabel)}</h3>
      <dl className="downtime__options">
        {options.map((option) => (
          <div key={lt(option.label)}>
            <dt>
              <span className="chip">{option.cost}</span> {lt(option.label)}
            </dt>
            <dd className="small">{lt(option.text)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
