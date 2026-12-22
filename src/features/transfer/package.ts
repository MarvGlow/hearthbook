import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import type { Id, MediaRef } from '../../core/model/types';
import { loadMedia, storeMediaInternally } from '../media/mediaRepo';
import { checkFile, importCampaignFile, parseCampaignFile, serialize, type CampaignFile, type FileProblem, type ImportMode } from './campaignFile';

export const CAMPAIGN_FILE_NAME = 'kampagne.hearthbook';
export const MANIFEST_NAME = 'manifest.json';
export const MAX_IMAGE_SIZE = 2048;

export interface PackageManifest {
  format: typeof FILE_FORMATS.package;
  formatVersion: number;
  kind: 'campaign' | 'player';
  profile: { id: string };
  campaignName: string;
  createdAt: string;
}

/** Makes an image smaller if needed; returns the original blob otherwise. Injected so tests can skip canvas. */
export type ImageShrinker = (blob: Blob, maxSize: number) => Promise<Blob>;

/** X2: shrinks images to at most 2048 px on the long side, in the browser. */
export const shrinkImage: ImageShrinker = async (blob, maxSize) => {
  if (typeof createImageBitmap !== 'function') return blob;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return blob; // not an image the browser can read: keep as is
  }
  const scale = maxSize / Math.max(bitmap.width, bitmap.height);
  if (scale >= 1) {
    bitmap.close();
    return blob;
  }
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const type = blob.type === 'image/png' ? 'image/png' : blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  let result: Blob | null;
  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    result = await canvas.convertToBlob({ type, quality: 0.88 });
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
    result = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
  }
  bitmap.close();
  return result ?? blob;
};

export interface PackageResult {
  zip: Uint8Array;
  /** Media that could not be found and are missing from the package. */
  missing: string[];
}

/** X2: ZIP with the campaign file (X5: a player package has kind "player") and all used images (no audio). */
export async function buildPackage(
  file: CampaignFile,
  campaignId: Id,
  shrink: ImageShrinker = shrinkImage,
  kind: PackageManifest['kind'] = 'campaign',
  /** Pictures made only for this package, by path (maps for players). */
  made: ReadonlyMap<string, Blob> = new Map(),
): Promise<PackageResult> {
  const manifest: PackageManifest = {
    format: FILE_FORMATS.package,
    formatVersion: FILE_FORMAT_VERSION,
    kind,
    profile: { id: file.profile.id },
    campaignName: file.campaign.name,
    createdAt: new Date().toISOString(),
  };
  const files: Zippable = {
    [MANIFEST_NAME]: strToU8(serialize(manifest)),
    [CAMPAIGN_FILE_NAME]: strToU8(serialize(file)),
  };
  const missing: string[] = [];
  const media: MediaRef[] = file.media.filter((m) => m.kind !== 'audio');
  for (const ref of media) {
    const own = made.get(ref.path);
    const loaded = own ? { status: 'ok' as const, blob: own } : await loadMedia(campaignId, ref.path);
    if (loaded.status !== 'ok') {
      missing.push(ref.path);
      continue;
    }
    const blob = ref.kind === 'image' || ref.kind === 'map' ? await shrink(loaded.blob, MAX_IMAGE_SIZE) : loaded.blob;
    // Images are already compressed; storing them avoids wasted time.
    files[ref.path] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  return { zip: zipSync(files, { level: 6 }), missing };
}

export type PackageParse =
  | { ok: true; kind: PackageManifest['kind']; file: CampaignFile; media: Map<string, Uint8Array> }
  | { ok: false; problem: FileProblem | { code: 'notAPackage' } };

export function readPackage(data: Uint8Array): PackageParse {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(data);
  } catch {
    return { ok: false, problem: { code: 'notAPackage' } };
  }
  const manifestData = entries[MANIFEST_NAME];
  const campaignData = entries[CAMPAIGN_FILE_NAME];
  if (!manifestData || !campaignData) return { ok: false, problem: { code: 'notAPackage' } };
  const manifest = checkFile<PackageManifest>(strFromU8(manifestData), FILE_FORMATS.package);
  if (!manifest.ok) return manifest;
  const parsed = parseCampaignFile(strFromU8(campaignData));
  if (!parsed.ok) return parsed;
  const media = new Map<string, Uint8Array>();
  for (const ref of parsed.file.media) {
    const bytes = entries[ref.path];
    if (bytes) media.set(ref.path, bytes);
  }
  return { ok: true, kind: manifest.file.kind === 'player' ? 'player' : 'campaign', file: parsed.file, media };
}

export function mimeOf(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    case 'pdf':
      return 'application/pdf';
    default:
      return 'image/jpeg';
  }
}

/** X3: imports a package; media go into the app storage (M5), so they work without folder access. */
export async function importPackage(
  parsed: Extract<PackageParse, { ok: true }>,
  mode: ImportMode,
): Promise<Id> {
  const campaignId = await importCampaignFile(parsed.file, mode);
  for (const ref of parsed.file.media) {
    const bytes = parsed.media.get(ref.path);
    if (!bytes) continue;
    await storeMediaInternally(campaignId, ref.path, ref.kind, new Blob([bytes as BlobPart], { type: mimeOf(ref.path) }));
  }
  return campaignId;
}
