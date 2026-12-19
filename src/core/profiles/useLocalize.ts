import { useTranslation } from 'react-i18next';
import { localize } from './registry';
import type { LocalizedText } from './types';

/** Picks profile texts in the language of the UI. */
export function useLocalize(): (text: LocalizedText | undefined) => string {
  const { i18n } = useTranslation();
  return (text) => localize(text, i18n.language);
}
