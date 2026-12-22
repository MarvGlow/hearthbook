import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { Id, RandomTable } from '../../core/model/types';
import { rollTable, type TableRoll } from '../../core/tables/tables';
import { useCampaign } from '../campaign/CampaignContext';
import { EntryCreated, type CreatedEntry } from './EntryCreated';
import { createItem } from './generatorRepo';
import { NoteButton } from './NoteButton';
import { RewardButton } from './RewardButton';
import { TableEditor } from './TableEditor';
import { copyTable, createTable } from './tableRepo';
import { recordRoll, useTableHome, useTables } from './useTables';

/** ZG1: choose a random table, roll on it, make own ones. */
export function TablesPanel() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const tables = useTables();
  const homeOf = useTableHome();
  const [selected, setSelected] = useState<Id | null>(null);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState<Id | null>(null);
  const table = selected ? tables.context.lookup(selected) : undefined;
  const home = table ? homeOf(table.id) : null;
  const toCampaign = { kind: 'campaign', campaignId: campaign.id } as const;

  if (table) {
    return (
      <div className="stack">
        <div className="row">
          <button type="button" className="button button--small" onClick={() => setSelected(null)}>
            <Icon name="back" /> {t('tables.all')}
          </button>
          <span className="muted small">{t(`tables.home.${home?.kind ?? 'profile'}`)}</span>
        </div>
        <TableRoller key={table.id} table={table} />
        <div className="row">
          {home?.kind === 'campaign' ? (
            <button
              type="button"
              className="button button--small"
              disabled={copied === table.id}
              onClick={async () => {
                await copyTable({ kind: 'library', profileId: campaign.profileId }, table.id, tables.context.lookup);
                setCopied(table.id);
              }}
            >
              {t(copied === table.id ? 'tables.copiedToLibrary' : 'tables.toLibrary')}
            </button>
          ) : (
            <button
              type="button"
              className="button button--small"
              onClick={async () => setSelected((await copyTable(toCampaign, table.id, tables.context.lookup)).id)}
            >
              {t('tables.toCampaign')}
            </button>
          )}
        </div>
        <TableEditor key={`edit-${table.id}`} table={table} home={home} onDeleted={() => setSelected(null)} />
      </div>
    );
  }

  const group = (kind: 'campaign' | 'library' | 'profile', list: RandomTable[]) =>
    list.length > 0 && (
      <section className="stack" aria-label={t(`tables.home.${kind}`)}>
        <h3 className="label">{t(`tables.home.${kind}`)}</h3>
        <ul className="tables__list">
          {[...list]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((item) => (
              <li key={item.id}>
                <button type="button" className="button button--small" onClick={() => setSelected(item.id)}>
                  {item.name}
                </button>
              </li>
            ))}
        </ul>
      </section>
    );

  return (
    <div className="stack">
      <form
        className="generators__choose"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          setName('');
          setSelected((await createTable(toCampaign, name)).id);
        }}
      >
        <label className="field">
          <span className="label">{t('tables.newLabel')}</span>
          <input
            className="input"
            value={name}
            placeholder={t('tables.newPlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button type="submit" className="button button--primary" disabled={!name.trim()}>
          {t('common.create')}
        </button>
      </form>
      {tables.campaign.length === 0 && <p className="empty-hint small">{t('tables.empty')}</p>}
      {group('campaign', tables.campaign)}
      {group('library', tables.library)}
      {group('profile', tables.profile)}
    </div>
  );
}

/** Rolls on one table; the result can go into the recap or become a new item. */
function TableRoller({ table }: { table: RandomTable }) {
  const { t } = useTranslation();
  const { campaign, profile } = useCampaign();
  const { context } = useTables();
  const [roll, setRoll] = useState<TableRoll | null>(null);
  const [created, setCreated] = useState<CreatedEntry | null>(null);
  const [rewarded, setRewarded] = useState(false);
  const [noted, setNoted] = useState(false);

  return (
    <div className="stack" aria-live="polite">
      <div className="row">
        <button
          type="button"
          className="button button--primary"
          disabled={table.rows.length === 0}
          onClick={() => {
            const result = rollTable(table, context);
            setRoll(result);
            setCreated(null);
            setRewarded(false);
            setNoted(false);
            recordRoll(table.name, result.text || t('tables.noResult', { number: result.rolled ?? 0 }));
          }}
        >
          {t('tables.roll', { name: table.name })}
        </button>
      </div>
      {roll && (
        <div className="generators__result">
          <span className="generators__text">
            {roll.rolled !== undefined && roll.text && <span className="muted">{roll.rolled}: </span>}
            {roll.text || t('tables.noResult', { number: roll.rolled ?? 0 })}
          </span>
          {roll.text && (
            <span className="row">
              {created ? (
                <EntryCreated entry={created} />
              ) : (
                <button
                  type="button"
                  className="button button--small"
                  onClick={async () => {
                    const { id, name } = await createItem(campaign.id, profile, roll.text, roll.item);
                    setCreated({ id, name });
                  }}
                >
                  {t('generators.asItem')}
                </button>
              )}
              <NoteButton title={table.name} text={roll.text} done={noted} onDone={() => setNoted(true)} />
              <RewardButton text={roll.text} done={rewarded} onDone={() => setRewarded(true)} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}
