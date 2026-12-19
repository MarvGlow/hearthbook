import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { permissionOf, requestAccess, supportsFilePicker } from '../../core/fs/folderAccess';
import type { Id, MediaRef } from '../../core/model/types';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import {
  addInternally,
  classifyHandle,
  copyIntoFolder,
  getCampaignFolder,
  IMAGE_TYPES,
  isImageFile,
} from './mediaRepo';
import { useMediaVersion } from './useMediaUrl';

interface Intake {
  /** Opens the file picker (in the campaign folder, if there is one). */
  choose: () => void;
  onDrop: (event: DragEvent) => void;
  onDragOver: (event: DragEvent) => void;
  /** Hidden input and the "copy into medien/?" question; render once. */
  elements: ReactNode;
}

/**
 * M1/M2: takes an image from the campaign folder (stored as relative reference),
 * offers to copy files from elsewhere into medien/, and keeps images inside the app
 * on devices without folder access (M5).
 */
export function useImageIntake(campaignId: Id, onPicked: (ref: MediaRef) => void): Intake {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const bump = useMediaVersion((s) => s.bump);
  const [outside, setOutside] = useState<{ file: File; folder: FileSystemDirectoryHandle } | null>(null);

  function fail(error: unknown) {
    toast(error instanceof Error ? error.message : String(error), 'error');
  }

  async function takeFile(file: File) {
    if (!isImageFile(file)) {
      toast(t('media.notAnImage'), 'error');
      return;
    }
    const folder = await getCampaignFolder(campaignId);
    if (folder) {
      // A plain file does not tell where it lies: offer to copy it into medien/.
      setOutside({ file, folder });
      return;
    }
    const path = await addInternally(campaignId, file);
    bump();
    onPicked({ path, kind: 'image' });
  }

  async function takeHandle(handle: FileSystemFileHandle, folder: FileSystemDirectoryHandle) {
    const result = await classifyHandle(folder, handle);
    if (result.kind === 'inside') {
      if (!isImageFile({ type: '', name: result.ref.path })) {
        toast(t('media.notAnImage'), 'error');
        return;
      }
      bump();
      onPicked(result.ref);
    } else {
      await takeFile(result.file);
    }
  }

  async function choose() {
    try {
      const folder = await getCampaignFolder(campaignId);
      if (folder && supportsFilePicker() && window.showOpenFilePicker) {
        if ((await permissionOf(folder)) !== 'granted' && !(await requestAccess(folder))) return;
        let handles: FileSystemFileHandle[];
        try {
          handles = await window.showOpenFilePicker({ id: 'media', startIn: folder, types: IMAGE_TYPES });
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          throw error;
        }
        const handle = handles[0];
        if (handle) await takeHandle(handle, folder);
        return;
      }
      input.current?.click();
    } catch (error) {
      fail(error);
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    const item = event.dataTransfer.items[0];
    // getAsFileSystemHandle must be called before the drop event ends.
    const handlePromise = item?.kind === 'file' ? item.getAsFileSystemHandle?.() : undefined;
    const file = event.dataTransfer.files[0];
    void (async () => {
      try {
        const folder = await getCampaignFolder(campaignId);
        const handle = handlePromise ? await handlePromise : null;
        if (folder && handle && handle.kind === 'file' && (await requestAccess(folder))) {
          await takeHandle(handle as FileSystemFileHandle, folder);
        } else if (file) {
          await takeFile(file);
        }
      } catch (error) {
        fail(error);
      }
    })();
  }

  const elements = (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void takeFile(file).catch(fail);
        }}
      />
      <ConfirmDialog
        open={outside !== null}
        title={t('media.outsideTitle')}
        message={t('media.outsideMessage', { file: outside?.file.name ?? '' })}
        confirmLabel={t('media.copy')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setOutside(null)}
        onConfirm={() => {
          const pending = outside;
          setOutside(null);
          if (!pending) return;
          void (async () => {
            if (!(await requestAccess(pending.folder))) return;
            const path = await copyIntoFolder(pending.folder, pending.file);
            bump();
            onPicked({ path, kind: 'image' });
          })().catch(fail);
        }}
      />
    </>
  );

  return {
    choose: () => void choose(),
    onDrop,
    onDragOver: (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    elements,
  };
}
