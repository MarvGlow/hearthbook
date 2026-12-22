import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { isIconName } from '../../core/icons/icons';
import { onMenuToggle } from '../../core/ui/menu';
import { db } from '../../core/db/database';
import type { CampaignRecord } from '../../core/db/types';
import type { Id } from '../../core/model/types';
import { BUNDLED_PROFILES, getProfile } from '../../core/profiles/registry';
import { useSettings } from '../../core/settings/settingsStore';
import { ConfirmDialog, PromptDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { relativeTime } from '../../core/ui/time';
import { toast } from '../../core/ui/toast';
import { backupOverdue, deleteCampaign, updateCampaign } from '../campaigns/campaignRepo';
import { libraryEntryCounts } from '../library/libraryRepo';
import { TransferHelpDialog } from '../exchange/TransferHelpDialog';
import { exportLibrary, saveCampaignFile } from '../transfer/actions';
import { ImportButton } from './ImportFlow';
import { NewCampaignDialog } from './NewCampaignDialog';
import './start.css';

interface Props {
  onOpenSettings: () => void;
}

export function StartScreen({ onOpenSettings }: Props) {
  const { t, i18n } = useTranslation();
  const openCampaign = useUi((s) => s.openCampaign);
  const backupReminder = useSettings((s) => s.backupReminder);
  const campaigns = useLiveQuery(() => db.campaigns.orderBy('updatedAt').reverse().toArray(), []);
  // S1: the newest session of each campaign.
  const lastSession = useLiveQuery(async () => {
    const numbers = new Map<Id, number>();
    await db.sessions.each((s) => {
      numbers.set(s.campaignId, Math.max(s.number, numbers.get(s.campaignId) ?? 0));
    });
    return numbers;
  }, []);
  const libraries = useLiveQuery(async () => {
    const counts = await libraryEntryCounts();
    return (await db.libraries.toArray()).map((l) => ({ ...l, count: counts.get(l.id) ?? 0 }));
  }, []);
  const [newOpen, setNewOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [renaming, setRenaming] = useState<CampaignRecord | null>(null);
  const [deleting, setDeleting] = useState<CampaignRecord | null>(null);

  const active = (campaigns ?? [])
    .filter((c) => c.archived === 0)
    .sort((a, b) => (b.lastOpenedAt ?? b.updatedAt).localeCompare(a.lastOpenedAt ?? a.updatedAt));
  const archived = (campaigns ?? []).filter((c) => c.archived === 1);
  const language = i18n.language;

  async function backup(campaign: CampaignRecord) {
    try {
      const result = await saveCampaignFile(campaign.id);
      toast(result.kind === 'folder' ? t('backup.savedToFolder', { folder: result.folder }) : t('backup.downloaded'));
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    }
  }

  /** S5: all active campaigns one after the other; one that fails does not stop the rest. */
  async function backupAll() {
    const failed: string[] = [];
    for (const campaign of active) {
      try {
        await saveCampaignFile(campaign.id);
      } catch {
        failed.push(campaign.name);
      }
    }
    const saved = active.length - failed.length;
    if (saved > 0) toast(t('start.backupAllDone', { count: saved }));
    if (failed.length > 0) toast(t('start.backupAllFailed', { names: failed.join(', ') }), 'error');
  }

  async function backupLibrary(profileId: string) {
    try {
      const result = await exportLibrary(profileId);
      toast(result.kind === 'folder' ? t('backup.libraryToFolder', { path: result.folder }) : t('backup.libraryDownloaded'));
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    }
  }

  function card(campaign: CampaignRecord) {
    const profile = getProfile(campaign.profileId);
    const opened = campaign.lastOpenedAt
      ? t('start.openedAgo', { when: relativeTime(campaign.lastOpenedAt, language) })
      : t('start.neverOpened');
    const number = lastSession?.get(campaign.id);
    // Players keep a journal, not sessions.
    const session = campaign.role === 'gm' && lastSession ? (number ? t('sessions.sessionN', { number }) : t('start.noSession')) : '';
    const overdue = !campaign.archived && backupReminder && backupOverdue(campaign);
    return (
      <li key={campaign.id} className={`campaign-card panel${overdue ? ' campaign-card--overdue' : ''}`}>
        <span className="campaign-card__swatch" style={{ background: campaign.accent }} aria-hidden="true">
          {isIconName(profile?.icon) ? <Icon name={profile.icon} /> : campaign.name.charAt(0).toUpperCase()}
        </span>
        <div className="campaign-card__text">
          <h3>{campaign.name}</h3>
          <p className="muted small">
            {[profile?.name ?? campaign.profileId, t(`role.${campaign.role}`), session, opened].filter(Boolean).join(' · ')}
          </p>
          <p className={`small campaign-card__backup${overdue ? ' campaign-card__backup--overdue' : ' muted'}`}>
            <Icon name="save" />
            {campaign.lastBackupAt
              ? t('start.backupAgo', { when: relativeTime(campaign.lastBackupAt, language) })
              : t('start.backupNever')}
            {overdue && campaign.lastBackupAt ? ` · ${t('start.backupOverdue')}` : ''}
          </p>
        </div>
        <div className="campaign-card__actions">
          <details className="menu" onToggle={onMenuToggle}>
            <summary className="button button--small">{t('common.more')}</summary>
            <div className="menu__items panel">
              <button type="button" className="button button--small" onClick={() => void backup(campaign)}>
                <Icon name="save" /> {t('start.backupNow')}
              </button>
              <button type="button" className="button button--small" onClick={() => setRenaming(campaign)}>
                <Icon name="rename" /> {t('common.rename')}
              </button>
              <button
                type="button"
                className="button button--small"
                onClick={() => void updateCampaign(campaign.id, { archived: campaign.archived ? 0 : 1 })}
              >
                <Icon name={campaign.archived ? 'undo' : 'archive'} /> {campaign.archived ? t('start.restore') : t('start.archive')}
              </button>
              <button type="button" className="button button--small" onClick={() => setDeleting(campaign)}>
                <Icon name="trash" /> {t('common.delete')}
              </button>
            </div>
          </details>
          <button
            type="button"
            className="button campaign-card__open"
            onClick={() => openCampaign(campaign.id)}
            aria-label={`${t('common.open')}: ${campaign.name}`}
          >
            {t('common.open')}
          </button>
        </div>
      </li>
    );
  }

  return (
    <div className="start">
      <header className="start__header">
        <div>
          <span className="label">{t('start.label')}</span>
          <h1 className="start__title">{t('app.name')}</h1>
        </div>
        <div className="row">
          <button type="button" className="button button--primary" onClick={() => setNewOpen(true)}>
            {t('start.newCampaign')}
          </button>
          <ImportButton onImported={(id: Id) => openCampaign(id)} />
          <ImportButton variant="character" onImported={(id: Id) => openCampaign(id)} />
          <button type="button" className="button" onClick={() => setHelpOpen(true)}>
            <Icon name="help" /> {t('transferHelp.open')}
          </button>
          <button type="button" className="button" onClick={onOpenSettings}>
            <Icon name="settings" /> {t('header.settings')}
          </button>
        </div>
      </header>

      <div className="start__columns">
        <section className="stack" aria-labelledby="campaigns-title">
          <h2 id="campaigns-title" className="label">
            {t('start.campaigns')}
          </h2>
          {campaigns && active.length === 0 && (
            <div className="panel stack">
              <h3>{t('start.emptyTitle')}</h3>
              <p className="empty-hint">{t('start.emptyHint')}</p>
            </div>
          )}
          <ul className="campaign-list">{active.map(card)}</ul>
          {archived.length > 0 && (
            <>
              <button type="button" className="button button--ghost start__toggle" onClick={() => setShowArchived((v) => !v)}>
                {showArchived ? t('start.hideArchived') : t('start.showArchived', { count: archived.length })}
              </button>
              {showArchived && (
                <>
                  <h2 className="label">{t('start.archivedCampaigns')}</h2>
                  <ul className="campaign-list">{archived.map(card)}</ul>
                </>
              )}
            </>
          )}
        </section>

        <aside className="stack">
          <section
            className="panel stack"
            aria-labelledby="backup-title"
          >
            <h2 id="backup-title" className="label">
              {t('start.backup')}
            </h2>
            {active.length === 0 && <p className="muted">{t('start.backupNone')}</p>}
            {active.length > 0 && (
              <>
                <button type="button" className="button" onClick={() => void backupAll()}>
                  <Icon name="save" /> {t('start.backupAll')}
                </button>
                <p className="muted small">{t('start.backupAllHint')}</p>
              </>
            )}
          </section>

          <section className="panel stack" aria-labelledby="libraries-title">
            <h2 id="libraries-title" className="label">
              {t('start.libraries')}
            </h2>
            {libraries && libraries.length === 0 && <p className="muted small">{t('start.librariesEmpty')}</p>}
            {libraries?.map((l) => (
              <div key={l.id} className="row start__library">
                <span>{t('start.libraryCount', { name: l.name, count: l.count })}</span>
                <button type="button" className="button button--small" onClick={() => void backupLibrary(l.profileId)}>
                  <Icon name="export" /> {t('start.exportLibrary')}
                </button>
              </div>
            ))}
          </section>

          <section className="panel stack" aria-labelledby="profiles-title">
            <h2 id="profiles-title" className="label">
              {t('start.profiles')}
            </h2>
            <p>{BUNDLED_PROFILES.map((p) => `${p.name} ${p.version}`).join(' · ')}</p>
          </section>
        </aside>
      </div>

      <TransferHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <NewCampaignDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          openCampaign(id);
        }}
      />
      <PromptDialog
        open={renaming !== null}
        title={t('start.renameTitle')}
        label={t('newCampaign.name')}
        initial={renaming?.name ?? ''}
        confirmLabel={t('common.rename')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setRenaming(null)}
        onConfirm={(name) => {
          if (renaming) void updateCampaign(renaming.id, { name });
          setRenaming(null);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t('start.deleteTitle')}
        message={t('start.deleteMessage', { name: deleting?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void deleteCampaign(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
