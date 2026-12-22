import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { supportsFolderAccess } from '../../core/fs/folderAccess';
import type { Id, MediaRef } from '../../core/model/types';
import { MediaImage } from './MediaImage';
import { getCampaignFolder } from './mediaRepo';
import { useImageIntake } from './useImageIntake';
import './media.css';

interface ImageFieldProps {
  campaignId: Id;
  image: MediaRef | undefined;
  alt: string;
  onChange: (image: MediaRef | undefined) => void;
}

/** Main image of an entry in detail level "full": choose, drop from Explorer, remove. */
export function ImageField({ campaignId, image, alt, onChange }: ImageFieldProps) {
  const { t } = useTranslation();
  const intake = useImageIntake(campaignId, (ref) => onChange(ref));
  const [hasFolder, setHasFolder] = useState(false);

  useEffect(() => {
    void getCampaignFolder(campaignId).then((folder) => setHasFolder(folder !== undefined));
  }, [campaignId]);

  return (
    <div className="image-field" onDrop={intake.onDrop} onDragOver={intake.onDragOver}>
      {image ? (
        <MediaImage campaignId={campaignId} media={image} alt={alt} size="large" zoomable />
      ) : (
        // Without folder access (e.g. iPad) there is no Explorer to drag from; the text below says enough.
        supportsFolderAccess() && <div className="image-field__drop">{t('media.dropHint')}</div>
      )}
      <div className="row">
        <button type="button" className="button button--small" onClick={intake.choose}>
          {t('media.chooseImage')}
        </button>
        {image && (
          <button type="button" className="button button--small button--ghost" onClick={() => onChange(undefined)}>
            {t('media.removeImage')}
          </button>
        )}
      </div>
      <p className="muted small">
        {image
          ? t('media.path', { path: image.path })
          : hasFolder || !supportsFolderAccess()
            ? hasFolder
              ? t('media.noImage')
              : t('media.noImageInternal')
            : t('media.needFolder')}
      </p>
      {intake.elements}
    </div>
  );
}

interface GalleryProps {
  campaignId: Id;
  gallery: MediaRef[];
  name: string;
  onChange: (gallery: MediaRef[]) => void;
  onMakeMain: (ref: MediaRef) => void;
}

/** M4: more images per entry; the same file may belong to several entries. */
export function Gallery({ campaignId, gallery, name, onChange, onMakeMain }: GalleryProps) {
  const { t } = useTranslation();
  const intake = useImageIntake(campaignId, (ref) => {
    if (!gallery.some((g) => g.path === ref.path)) onChange([...gallery, ref]);
  });

  return (
    <section className="stack" aria-label={t('media.gallery')} onDrop={intake.onDrop} onDragOver={intake.onDragOver}>
      <h3 className="label">{t('media.gallery')}</h3>
      {gallery.length > 0 && (
        <ul className="gallery" role="list">
          {gallery.map((ref, index) => (
            <li key={ref.path} className="gallery__item">
              <MediaImage campaignId={campaignId} media={ref} alt={`${name} ${index + 1}`} size="medium" zoomable />
              <div className="row">
                <button type="button" className="button button--small" onClick={() => onMakeMain(ref)}>
                  {t('media.makeMain')}
                </button>
                <button
                  type="button"
                  className="button button--small button--ghost"
                  aria-label={`${t('media.removeFromGallery')}: ${ref.path}`}
                  onClick={() => onChange(gallery.filter((g) => g.path !== ref.path))}
                >
                  <Icon name="close" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="button button--small" style={{ alignSelf: 'flex-start' }} onClick={intake.choose}>
        {t('media.addToGallery')}
      </button>
      {intake.elements}
    </section>
  );
}
