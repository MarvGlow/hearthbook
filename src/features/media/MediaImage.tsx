import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { requestAccess } from '../../core/fs/folderAccess';
import type { Id, MediaRef } from '../../core/model/types';
import { Dialog } from '../../core/ui/Dialog';
import { getCampaignFolder } from './mediaRepo';
import { useMediaUrl, useMediaVersion } from './useMediaUrl';
import './media.css';

interface Props {
  campaignId: Id;
  media: MediaRef;
  alt: string;
  size: 'thumb' | 'medium' | 'large';
  /** Click opens the image in full screen (M3). */
  zoomable?: boolean;
}

/** An image from a reference, with a visible warning if the file is missing (G10). */
export function MediaImage({ campaignId, media, alt, size, zoomable }: Props) {
  const { t } = useTranslation();
  const state = useMediaUrl(campaignId, media.path);
  const bump = useMediaVersion((s) => s.bump);
  const [full, setFull] = useState(false);

  if (state.status === 'loading') return <span className={`media media--${size} media--loading`} aria-hidden="true" />;

  if (state.status !== 'ok') {
    const missing = state.status === 'missing';
    return (
      <span className={`media media--${size} media--warning`} role="img" aria-label={`${alt}: ${missing ? t('warnings.missingMedia', { path: media.path }) : t('warnings.noAccessMedia')}`}>
        {size === 'thumb' ? (
          <span aria-hidden="true">!</span>
        ) : missing ? (
          <span className="media__warning-text">{t('warnings.missingMedia', { path: media.path })}</span>
        ) : (
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              const folder = await getCampaignFolder(campaignId);
              if (folder && (await requestAccess(folder))) bump();
            }}
          >
            {t('warnings.grantAccess')}
          </button>
        )}
      </span>
    );
  }

  const image = <img className={`media media--${size}`} src={state.url} alt={alt} draggable={false} />;
  if (!zoomable) return image;
  return (
    <>
      <button type="button" className="media__zoom" onClick={() => setFull(true)} aria-label={t('media.fullscreen', { name: alt })}>
        {image}
      </button>
      <Dialog open={full} onClose={() => setFull(false)} title={alt} wide className="lightbox">
        <img className="lightbox__image" src={state.url} alt={alt} />
        <div className="row">
          <span className="muted small">{t('media.path', { path: media.path })}</span>
          <button type="button" className="button" onClick={() => setFull(false)} style={{ marginLeft: 'auto' }}>
            {t('common.close')}
          </button>
        </div>
      </Dialog>
    </>
  );
}
