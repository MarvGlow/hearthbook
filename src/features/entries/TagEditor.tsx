import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';

interface Props {
  tags: string[];
  onChange: (tags: string[]) => void;
}

/** E11: tags as chips; Enter or comma adds one. */
export function TagEditor({ tags, onChange }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  function add() {
    const next = draft
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag && !tags.includes(tag));
    if (next.length) onChange([...tags, ...next]);
    setDraft('');
  }

  return (
    <div className="field">
      <span className="label">{t('entries.tags')}</span>
      <div className="row">
        {tags.map((tag) => (
          <span key={tag} className="chip">
            {tag}
            <button
              type="button"
              className="chip__button"
              aria-label={t('entries.removeTag', { tag })}
              onClick={() => onChange(tags.filter((x) => x !== tag))}
            >
              <Icon name="close" />
            </button>
          </span>
        ))}
        <input
          className="input tag-input"
          value={draft}
          placeholder={t('entries.addTag')}
          aria-label={t('entries.addTag')}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              add();
            }
          }}
        />
      </div>
    </div>
  );
}
