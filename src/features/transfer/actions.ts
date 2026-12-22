import { db } from '../../core/db/database';
import { downloadName, getRootHandle, permissionOf, requestAccess, writeFile } from '../../core/fs/folderAccess';
import type { Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { markBackedUp } from '../campaigns/campaignRepo';
import { fromRecord } from '../entries/entryRepo';
import { playerMapPath, renderPlayerMap } from '../maps/mapImages';
import { getCampaignFolder } from '../media/mediaRepo';
import { buildCampaignFile, parseCampaignFile, serialize, type CampaignFile, type FileProblem } from './campaignFile';
import { buildCharacterCard, parseCharacterCard, type CharacterCardFile } from './characterCard';
import { buildPlayerPackageFile } from './playerPackage';
import { buildLibraryFile, parseLibraryFile, type LibraryFile } from './libraryFile';
import { buildPackage, CAMPAIGN_FILE_NAME, readPackage, type PackageParse } from './package';

/** Fallback without folder access: the browser downloads the file. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 10_000);
}

export type SaveResult = { kind: 'folder'; folder: string } | { kind: 'download' };

/**
 * X1: saves the campaign file. With a campaign folder (Windows) directly into it,
 * otherwise as a download. Must run inside a click, so permission can be asked for.
 */
export async function saveCampaignFile(campaignId: Id): Promise<SaveResult> {
  // Ask for folder access first, while the click still counts as user activation.
  const folder = await getCampaignFolder(campaignId);
  const canWrite = folder ? await requestAccess(folder) : false;
  const file = await buildCampaignFile(campaignId);
  const text = serialize(file);
  if (folder && canWrite) {
    await writeFile(folder, CAMPAIGN_FILE_NAME, text);
    await markBackedUp(campaignId);
    return { kind: 'folder', folder: folder.name };
  }
  downloadBlob(new Blob([text], { type: 'application/json' }), `${downloadName(file.campaign.name)}.hearthbook`);
  await markBackedUp(campaignId);
  return { kind: 'download' };
}

/** X2: exports the package as a download. Returns paths of images that could not be found. */
export async function exportPackage(campaignId: Id): Promise<string[]> {
  const folder = await getCampaignFolder(campaignId);
  if (folder && (await permissionOf(folder)) === 'prompt') await requestAccess(folder);
  const file = await buildCampaignFile(campaignId);
  const { zip, missing } = await buildPackage(file, campaignId);
  downloadBlob(new Blob([zip as BlobPart], { type: 'application/zip' }), `${downloadName(file.campaign.name)}.hearthpack`);
  await markBackedUp(campaignId);
  return missing;
}

/** X5: exports a player package with the chosen entries, maps and board as a download. Returns paths of images that could not be found. */
export async function exportPlayerPackage(
  campaignId: Id,
  chosenIds: readonly Id[],
  mapIds: readonly Id[] = [],
  withBoard = false,
): Promise<string[]> {
  const folder = await getCampaignFolder(campaignId);
  if (folder && (await permissionOf(folder)) === 'prompt') await requestAccess(folder);
  // Maps become flat pictures first; one whose image is missing stays out of the package.
  const pictures = new Map<string, Blob>();
  const rendered: Id[] = [];
  const missingMaps: string[] = [];
  for (const map of (await db.campaigns.get(campaignId))?.maps ?? []) {
    if (!mapIds.includes(map.id)) continue;
    const result = await renderPlayerMap(campaignId, map);
    if ('blob' in result) {
      pictures.set(playerMapPath(map.id), result.blob);
      rendered.push(map.id);
    } else missingMaps.push(...result.missing);
  }
  const file = await buildPlayerPackageFile(campaignId, chosenIds, rendered, withBoard);
  const { zip, missing } = await buildPackage(file, campaignId, undefined, 'player', pictures);
  downloadBlob(
    new Blob([zip as BlobPart], { type: 'application/zip' }),
    `${downloadName(file.campaign.name)}-spieler.hearthpack`,
  );
  return [...missing, ...missingMaps];
}

/** X6, player side: saves the character card into the campaign folder (Windows) or downloads it. */
export async function exportCharacterCard(campaignId: Id, entryId: Id): Promise<SaveResult> {
  const folder = await getCampaignFolder(campaignId);
  const canWrite = folder ? await requestAccess(folder) : false;
  const campaign = await db.campaigns.get(campaignId);
  const record = await db.entries.get(entryId);
  const profile = campaign ? getProfile(campaign.profileId) : undefined;
  if (!record || !profile) throw new Error(`Character ${entryId} not found`);
  const card = buildCharacterCard(fromRecord(record), profile);
  const text = serialize(card);
  const name = `${downloadName(record.name)}.hearthchar`;
  if (folder && canWrite) {
    await writeFile(folder, name, text);
    return { kind: 'folder', folder: `${folder.name}/${name}` };
  }
  downloadBlob(new Blob([text], { type: 'application/json' }), name);
  return { kind: 'download' };
}

/** X4: saves the library into "Bibliothek/<profile>.hearthlib" of the Hearthbook folder, or downloads it. */
export async function exportLibrary(profileId: string): Promise<SaveResult> {
  const root = await getRootHandle();
  const canWrite = root ? await requestAccess(root) : false;
  const text = serialize(await buildLibraryFile(profileId));
  const name = `${profileId}.hearthlib`;
  if (root && canWrite) {
    await writeFile(root, `Bibliothek/${name}`, text);
    return { kind: 'folder', folder: `${root.name}/Bibliothek/${name}` };
  }
  downloadBlob(new Blob([text], { type: 'application/json' }), name);
  return { kind: 'download' };
}

export type ImportCandidate =
  | { kind: 'campaign'; file: CampaignFile }
  | { kind: 'package'; parsed: Extract<PackageParse, { ok: true }> }
  | { kind: 'playerPackage'; parsed: Extract<PackageParse, { ok: true }> }
  | { kind: 'character'; file: CharacterCardFile }
  | { kind: 'library'; file: LibraryFile }
  | { kind: 'problem'; problem: FileProblem | { code: 'notAPackage' } };

function isZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b;
}

/** Reads any Hearthbook file and tells what it is (S4). */
export async function readImportFile(file: Blob): Promise<ImportCandidate> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isZip(bytes)) {
    const parsed = readPackage(bytes);
    if (!parsed.ok) return { kind: 'problem', problem: parsed.problem };
    return parsed.kind === 'player' ? { kind: 'playerPackage', parsed } : { kind: 'package', parsed };
  }
  const text = new TextDecoder().decode(bytes);
  let format: unknown;
  try {
    format = (JSON.parse(text) as { format?: unknown }).format;
  } catch {
    return { kind: 'problem', problem: { code: 'invalidJson' } };
  }
  if (format === 'hearthbook.character') {
    const parsed = parseCharacterCard(text);
    return parsed.ok ? { kind: 'character', file: parsed.file } : { kind: 'problem', problem: parsed.problem };
  }
  if (format === 'hearthbook.library') {
    const parsed = parseLibraryFile(text);
    return parsed.ok ? { kind: 'library', file: parsed.file } : { kind: 'problem', problem: parsed.problem };
  }
  const parsed = parseCampaignFile(text);
  return parsed.ok ? { kind: 'campaign', file: parsed.file } : { kind: 'problem', problem: parsed.problem };
}

export async function campaignNameOnDevice(id: Id): Promise<string | undefined> {
  return (await db.campaigns.get(id))?.name;
}
