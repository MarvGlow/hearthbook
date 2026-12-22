import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { PHASES, useUi } from '../../core/ui/store';

export function PhaseSwitcher() {
  const { t } = useTranslation();
  const phase = useUi((s) => s.phase);
  const setPhase = useUi((s) => s.setPhase);

  return (
    <div className="phase-switcher" role="group" aria-label={t('phase.label')}>
      {PHASES.map((p) => (
        <button key={p} type="button" className="button" aria-pressed={phase === p} onClick={() => setPhase(p)}>
          <Icon name={p} /> {t(`phase.${p}`)}
        </button>
      ))}
    </div>
  );
}
