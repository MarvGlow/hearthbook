import { useState, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { relativePath, requestAccess } from '../../core/fs/folderAccess';
import type { Id } from '../../core/model/types';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { AUDIO_TYPES, copyIntoFolder, getCampaignFolder, isAudioFile, MEDIA_FOLDER } from '../media/mediaRepo';
import { useMediaVersion } from '../media/useMediaUrl';

export const MUSIC_FOLDER = `${MEDIA_FOLDER}/musik`;

interface Pending {
  folder: FileSystemDirectoryHandle;
  files: File[];
}

interface Intake {
  choose: () => void;
  onDrop: (event: DragEvent) => void;
  onDragOver: (event: DragEvent) => void;
  /** The "copy into medien/musik/?" question; render once. */
  elements: ReactNode;
}

/**
 * MU2: takes sound files from the campaign folder as relative references (D5) and offers to copy
 * files from elsewhere into medien/musik/ (D6). Several files at once are fine.
 */
export function useAudioIntake(campaignId: Id, onPicked: (paths: string[]) => void): Intake {
  const { t } = useTranslation();
  const bump = useMediaVersion((s) => s.bump);
  const [pending, setPending] = useState<Pending | null>(null);
  const fail = (error: unknown) => toast(error instanceof Error ? error.message : String(error), 'error');

  async function take(folder: FileSystemDirectoryHandle, handles: FileSystemFileHandle[]) {
    const audio = handles.filter((h) => isAudioFile(h.name));
    if (audio.length < handles.length) toast(t('music.notAudio'), 'error');
    const inside: string[] = [];
    const outside: File[] = [];
    for (const handle of audio) {
      const path = await relativePath(folder, handle);
      if (path) inside.push(path);
      else outside.push(await handle.getFile());
    }
    if (inside.length) {
      bump();
      onPicked(inside);
    }
    if (outside.length) setPending({ folder, files: outside });
  }

  async function choose() {
    const folder = await getCampaignFolder(campaignId);
    if (!folder || !window.showOpenFilePicker) {
      toast(t('music.needFolder'), 'error');
      return;
    }
    if (!(await requestAccess(folder))) return;
    let handles: FileSystemFileHandle[];
    try {
      handles = await window.showOpenFilePicker({ id: 'music', startIn: folder, multiple: true, types: AUDIO_TYPES });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      throw error;
    }
    await take(folder, handles);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    // Handles must be asked for before the drop event ends.
    const promises = [...event.dataTransfer.items].filter((i) => i.kind === 'file').map((i) => i.getAsFileSystemHandle?.());
    if (promises.length === 0) return;
    void (async () => {
      const handles = (await Promise.all(promises)).filter((h): h is FileSystemFileHandle => h?.kind === 'file');
      const folder = await getCampaignFolder(campaignId);
      if (!folder) toast(t('music.needFolder'), 'error');
      else if (await requestAccess(folder)) await take(folder, handles);
    })().catch(fail);
  }

  async function copy({ folder, files }: Pending) {
    const paths: string[] = [];
    try {
      for (const file of files) paths.push(await copyIntoFolder(folder, file, MUSIC_FOLDER));
    } finally {
      if (paths.length) {
        bump();
        onPicked(paths);
      }
    }
  }

  return {
    choose: () => void choose().catch(fail),
    onDrop,
    onDragOver: (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    },
    elements: (
      <ConfirmDialog
        open={pending !== null}
        title={t('music.outsideTitle')}
        message={t('music.outsideMessage', { files: pending?.files.map((f) => f.name).join(', ') ?? '' })}
        confirmLabel={t('music.copy')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          setPending(null);
          if (pending) void copy(pending).catch(fail);
        }}
      />
    ),
  };
}
