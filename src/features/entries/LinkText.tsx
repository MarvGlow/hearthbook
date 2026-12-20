import { useTranslation } from 'react-i18next';
import { segments } from '../../core/links/richText';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { GlossaryText } from '../glossary/GlossaryText';

/** Shows text with links: the stored id is resolved to the current name (V3, V5). Glossary terms are highlighted (R2). */
export function LinkText({ text }: { text: string }) {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);

  return (
    <>
      {segments(text).map((segment, index) => {
        if (segment.kind === 'text') {
          return (
            <span key={index}>
              <GlossaryText text={segment.value} />
            </span>
          );
        }
        const target = byId.get(segment.id);
        if (!target) {
          return (
            <span key={index} className="link link--missing">
              {t('links.missingLink')}
            </span>
          );
        }
        const label = target.archived ? t('links.archivedLink', { name: target.name }) : target.name;
        return (
          <button
            key={index}
            type="button"
            className={`link${target.archived ? ' link--archived' : ''}`}
            onClick={(event) => {
              event.stopPropagation();
              openEntry(target.id);
            }}
            aria-label={t('links.openLink', { name: label })}
          >
            @{label}
          </button>
        );
      })}
    </>
  );
}
