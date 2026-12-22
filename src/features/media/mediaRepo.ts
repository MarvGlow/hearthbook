import { db } from '../../core/db/database';
import { mediaRecordId } from '../../core/db/types';
import { fileExists, getHandle, permissionOf, readFile, relativePath, safeName, writeFile } from '../../core/fs/folderAccess';
import type { Id, MediaKind, MediaRef } from '../../core/model/types';

export const MEDIA_FOLDER = 'medien';

export type MediaLoad =
  | { status: 'ok'; blob: Blob }
  /** The reference points nowhere (G10). */
  | { status: 'missing' }
  /** The campaign folder needs permission again (G10). */
  | { status: 'noAccess' };

export const getCampaignFolder = (campaignId: Id) => getHandle(campaignId);

/**
 * Finds the file behind a reference: in the campaign folder (Windows) and, as fallback,
 * inside the app (media from packages or devices without folder access, M5).
 */
export async function loadMedia(campaignId: Id, path: string): Promise<MediaLoad> {
  const folder = await getCampaignFolder(campaignId);
  let needsAccess = false;
  if (folder) {
    const permission = await permissionOf(folder);
    if (permission === 'granted') {
      const file = await readFile(folder, path);
      if (file) return { status: 'ok', blob: file };
    } else {
      needsAccess = true;
    }
  }
  const stored = await db.media.get(mediaRecordId(campaignId, path));
  if (stored) return { status: 'ok', blob: stored.blob };
  return needsAccess ? { status: 'noAccess' } : { status: 'missing' };
}

export function storeMediaInternally(campaignId: Id, path: string, kind: MediaKind, blob: Blob): Promise<unknown> {
  return db.media.put({ id: mediaRecordId(campaignId, path), campaignId, path, kind, blob });
}

/** "merla.jpg" → "merla-2.jpg" until `taken` says no. */
export async function uniqueName(name: string, taken: (candidate: string) => Promise<boolean>): Promise<string> {
  const safe = safeName(name);
  const dot = safe.lastIndexOf('.');
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const ext = dot > 0 ? safe.slice(dot) : '';
  let candidate = safe;
  for (let n = 2; await taken(candidate); n++) candidate = `${stem}-${n}${ext}`;
  return candidate;
}

/** M2/D6: copies a file into `medien/` of the campaign folder and returns its relative path. */
export async function copyIntoFolder(folder: FileSystemDirectoryHandle, file: File, into: string = MEDIA_FOLDER): Promise<string> {
  const name = await uniqueName(file.name, (c) => fileExists(folder, `${into}/${c}`));
  const path = `${into}/${name}`;
  await writeFile(folder, path, file);
  return path;
}

/** M5: without folder access, the image is kept inside the app under the same kind of path. */
export async function addInternally(
  campaignId: Id,
  file: File,
  kind: MediaKind = 'image',
  into: string = MEDIA_FOLDER,
): Promise<string> {
  const name = await uniqueName(file.name, async (c) =>
    (await db.media.get(mediaRecordId(campaignId, `${into}/${c}`))) !== undefined,
  );
  const path = `${into}/${name}`;
  await storeMediaInternally(campaignId, path, kind, file);
  return path;
}

export type PickedImage =
  | { kind: 'inside'; ref: MediaRef }
  /** The file lies outside the campaign folder: the user is asked to copy it (M2). */
  | { kind: 'outside'; file: File };

/** Checks whether a picked or dropped file lies inside the campaign folder. */
export async function classifyHandle(folder: FileSystemDirectoryHandle, handle: FileSystemFileHandle): Promise<PickedImage> {
  const path = await relativePath(folder, handle);
  if (path) return { kind: 'inside', ref: { path, kind: 'image' } };
  return { kind: 'outside', file: await handle.getFile() };
}

export const IMAGE_TYPES: FilePickerAcceptType[] = [
  { description: 'Bilder', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'] } },
];

/** Maps also come from PDF pages (KA1). */
export const MAP_FILE_TYPES: FilePickerAcceptType[] = [
  {
    description: 'Bilder und PDF',
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'], 'application/pdf': ['.pdf'] },
  },
];

export function isImageFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif)$/i.test(file.name);
}

const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.ogg', '.oga', '.opus', '.wav', '.flac', '.weba'];

export const AUDIO_TYPES: FilePickerAcceptType[] = [{ description: 'Audio', accept: { 'audio/*': AUDIO_EXTENSIONS } }];

export function isAudioFile(name: string): boolean {
  return AUDIO_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext));
}
