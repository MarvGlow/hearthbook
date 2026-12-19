import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import { PhaseSwitcher } from './PhaseSwitcher';
import { SettingsDialog } from './SettingsDialog';
import './shell.css';

interface Props {
  /** Slot for the service worker notice; left out in tests. */
  notice?: ReactNode;
}

export function AppShell({ notice }: Props) {
  const { t } = useTranslation();
  const phase = useUi((s) => s.phase);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="shell">
      <header className="shell__header panel">
        <div className="shell__title">
          <span className="label">{t('header.noCampaign')}</span>
          <h1>{t('app.name')}</h1>
        </div>
        <PhaseSwitcher />
        <button type="button" className="button" onClick={() => setSettingsOpen(true)}>
          {t('header.settings')}
        </button>
      </header>

      <div className="shell__columns">
        <nav className="shell__sidebar panel" aria-label={t('layout.sidebar')}>
          <span className="label">{t('layout.sidebar')}</span>
        </nav>
        <main className="shell__content panel" aria-label={t('layout.content')}>
          <h2>{t(`phaseQuestion.${phase}`)}</h2>
          <p className="shell__hint">{t('layout.emptyHint')}</p>
        </main>
        <aside className="shell__context panel" aria-label={t('layout.context')}>
          <span className="label">{t('layout.context')}</span>
        </aside>
      </div>

      {notice}
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
