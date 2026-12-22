import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import type { Entry } from '../../core/model/types';
import { getTemplate, typeLabel } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';
import { MediaImage } from '../media/MediaImage';
import { cardFieldTexts } from './cardFields';

interface Props {
  entry: Entry;
  onOpen?: () => void;
  active?: boolean;
  /** Hide the type (e.g. in a list already grouped by type). */
  hideType?: boolean;
}

/** Detail level "card" (I6): small image, name, type, 1–2 key facts. Used in lists, search and links. */
export function EntryCard({ entry, onOpen, active, hideType }: Props) {
  const { i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile, byId } = useCampaign();
  const facts = cardFieldTexts(entry, getTemplate(profile, entry.type), lt, (id) => byId.get(id)?.name);
  const meta = [hideType ? null : typeLabel(profile, entry.type, i18n.language), ...facts].filter(Boolean).join(' · ');

  const content = (
    <>
      {entry.image && <MediaImage campaignId={campaign.id} media={entry.image} alt={entry.name} size="thumb" />}
      {!entry.image && !hideType && <Icon name={typeIcon(entry.type)} className="icon--type" />}
      <span className="entry-card__text">
        <span className="entry-card__name">{entry.name}</span>
        {meta && <span className="entry-card__meta">{meta}</span>}
      </span>
    </>
  );

  if (!onOpen) return <div className="entry-card">{content}</div>;
  return (
    <button type="button" className={`entry-card entry-card--button${active ? ' entry-card--active' : ''}`} onClick={onOpen} aria-current={active ? 'true' : undefined}>
      {content}
    </button>
  );
}
