import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { DiceHowToDef } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { Dialog } from '../../core/ui/Dialog';

/** Button and dialog that explain a test in this system: steps, what changes it, when it succeeds. */
export function DiceHowTo({ howTo, compact = false }: { howTo: DiceHowToDef; compact?: boolean }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="button dice-bar__how-to"
        aria-label={t('dice.howTo')}
        title={t('dice.howTo')}
        onClick={() => setOpen(true)}
      >
        <Icon name="help" /> {!compact && t('dice.howTo')}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('dice.howTo')}
        closeOnBackdrop
        actions={
          <button type="button" className="button button--primary" onClick={() => setOpen(false)}>
            {t('common.close')}
          </button>
        }
      >
        {/* The dialog starts here, not at the button at its end, so it opens at the top. */}
        <ol className="how-to" tabIndex={-1} ref={(element) => element?.setAttribute('autofocus', '')}>
          {howTo.steps.map((step) => (
            <li key={lt(step.title)}>
              <strong>{lt(step.title)}</strong>
              <p>{lt(step.text)}</p>
            </li>
          ))}
        </ol>
        <section className="stack">
          <h3 className="label">{t('dice.howToModifiers')}</h3>
          <dl className="how-to__modifiers">
            {howTo.modifiers.map((modifier) => (
              <div key={lt(modifier.title)}>
                <dt>{lt(modifier.title)}</dt>
                <dd>{lt(modifier.text)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </Dialog>
    </>
  );
}
