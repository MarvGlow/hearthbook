import { useTranslation } from 'react-i18next';
import { Icon } from '../../../core/icons/Icon';

export interface Fold {
  open: boolean;
  /** Shown next to the name while closed. */
  empty?: boolean;
  onToggle: () => void;
}

/** Heading of a block that opens and closes it. */
export function FoldHeading({ label, fold }: { label: string; fold: Fold }) {
  const { t } = useTranslation();
  return (
    <h3 className="block__fold-heading">
      <button type="button" className="block__fold label" aria-expanded={fold.open} onClick={fold.onToggle}>
        <Icon name={fold.open ? 'chevron-down' : 'chevron-right'} />
        {label}
        {!fold.open && fold.empty && <span className="block__fold-empty">{t('blocks.foldEmpty')}</span>}
      </button>
    </h3>
  );
}
