import { useTranslation } from 'react-i18next';
import { getTemplate } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';

/**
 * Name and placeholder of the field "Klasse & Stufe" (stage 5): a profile can call it something
 * else, e.g. "Beruf" (Cthulhu) or "Fachgebiet" (Wilderfeast).
 */
export function useClassLevelLabel(profile: SystemProfile | undefined): { label: string; placeholder: string } {
  const { t } = useTranslation();
  const lt = useLocalize();
  const own = getTemplate(profile, 'player-character')?.classLevelLabel;
  return own
    ? { label: lt(own), placeholder: lt(own) }
    : { label: t('entries.classLevel'), placeholder: t('entries.classLevelPlaceholder') };
}
