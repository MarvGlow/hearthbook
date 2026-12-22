import { useState, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { requestAccess } from '../../core/fs/folderAccess';
import type { CampaignMap, Id, MediaRef } from '../../core/model/types';
import { toast } from '../../core/ui/toast';
import { getCampaignFolder, loadMedia } from '../media/mediaRepo';
import { useImageIntake } from '../media/useImageIntake';
import { useMediaVersion } from '../media/useMediaUrl';
import { canvasBlob, imageSize, MAP_FOLDER, storeMapImage } from './mapImages';
import { PdfPageDialog } from './PdfPageDialog';

export interface TakenImage {
  /** Always with width and height. */
  image: MediaRef & { width: number; height: number };
  /** From the file name. */
  name: string;
  source?: CampaignMap['source'];
}

const stem = (path: string) => (path.split('/').pop() ?? path).replace(/\.[^.]+$/, '');

/** KA1: takes an image or one page of a PDF as the picture of a map or of a layer. */
export function useMapImage(
  campaignId: Id,
  onTaken: (taken: TakenImage) => Promise<void> | void,
): { choose: () => void; onDrop: (event: DragEvent) => void; onDragOver: (event: DragEvent) => void; elements: ReactNode } {
  const { t } = useTranslation();
  const bump = useMediaVersion((s) => s.bump);
  const [pdf, setPdf] = useState<File | null>(null);

  async function takeImage(ref: MediaRef) {
    try {
      const loaded = await loadMedia(campaignId, ref.path);
      if (loaded.status !== 'ok') throw new Error(ref.path);
      const size = await imageSize(loaded.blob);
      await onTaken({ image: { ...ref, ...size }, name: stem(ref.path) });
    } catch {
      toast(t('maps.unreadable'), 'error');
    }
  }

  const intake = useImageIntake(campaignId, (ref) => void takeImage(ref), { kind: 'map', into: MAP_FOLDER, onPdf: setPdf });

  return {
    choose: intake.choose,
    onDrop: intake.onDrop,
    onDragOver: intake.onDragOver,
    elements: (
      <>
        {intake.elements}
        {pdf && (
          <PdfPageDialog
            file={pdf}
            onClose={() => setPdf(null)}
            onTake={async ({ canvas, number }) => {
              const folder = await getCampaignFolder(campaignId);
              if (folder) await requestAccess(folder);
              const name = `${stem(pdf.name)} S${number}`;
              const blob = await canvasBlob(canvas, 'image/jpeg');
              const path = await storeMapImage(campaignId, new File([blob], `${name}.jpg`, { type: blob.type }));
              bump();
              await onTaken({
                image: { path, kind: 'map', width: canvas.width, height: canvas.height },
                name,
                source: { file: pdf.name, page: number },
              });
            }}
          />
        )}
      </>
    ),
  };
}
