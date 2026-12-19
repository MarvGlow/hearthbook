import { db } from '../db/database';
import { ROOT_HANDLE_ID } from '../db/types';

/**
 * Folder access via the File System Access API (Edge/Chrome on Windows).
 * Always feature-detected, never browser-detected. Without it (e.g. iPad),
 * media live inside the app and files are downloaded/uploaded.
 */
export function supportsFolderAccess(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export function supportsFilePicker(): boolean {
  return typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function';
}

export async function pickDirectory(id: string, startIn?: FileSystemHandle): Promise<FileSystemDirectoryHandle | undefined> {
  if (!window.showDirectoryPicker) return undefined;
  try {
    return await window.showDirectoryPicker({ id, mode: 'readwrite', startIn });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return undefined;
    throw error;
  }
}

export async function getHandle(id: string): Promise<FileSystemDirectoryHandle | undefined> {
  try {
    return (await db.handles.get(id))?.handle;
  } catch {
    return undefined;
  }
}

export async function saveHandle(id: string, handle: FileSystemDirectoryHandle): Promise<void> {
  await db.handles.put({ id, handle });
}

export const getRootHandle = () => getHandle(ROOT_HANDLE_ID);
export const saveRootHandle = (handle: FileSystemDirectoryHandle) => saveHandle(ROOT_HANDLE_ID, handle);

export type PermissionStatus = 'granted' | 'prompt' | 'denied';

/** Current permission without asking the user. */
export async function permissionOf(handle: FileSystemHandle): Promise<PermissionStatus> {
  if (!handle.queryPermission) return 'granted';
  return handle.queryPermission({ mode: 'readwrite' });
}

/** Asks the user again; must run inside a click (user activation). */
export async function requestAccess(handle: FileSystemHandle): Promise<boolean> {
  if ((await permissionOf(handle)) === 'granted') return true;
  if (!handle.requestPermission) return false;
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
}

function splitPath(path: string): string[] {
  return path.split('/').filter((part) => part && part !== '.' && part !== '..');
}

export async function getSubdirectory(
  dir: FileSystemDirectoryHandle,
  path: string,
  create: boolean,
): Promise<FileSystemDirectoryHandle | undefined> {
  let current = dir;
  try {
    for (const part of splitPath(path)) current = await current.getDirectoryHandle(part, { create });
    return current;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return undefined;
    throw error;
  }
}

/** Reads a file by relative path; undefined if it does not exist. */
export async function readFile(dir: FileSystemDirectoryHandle, path: string): Promise<File | undefined> {
  const parts = splitPath(path);
  const name = parts.pop();
  if (!name) return undefined;
  const parent = await getSubdirectory(dir, parts.join('/'), false);
  if (!parent) return undefined;
  try {
    return await (await parent.getFileHandle(name)).getFile();
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')) {
      return undefined;
    }
    throw error;
  }
}

export async function fileExists(dir: FileSystemDirectoryHandle, path: string): Promise<boolean> {
  return (await readFile(dir, path)) !== undefined;
}

/** Writes a file by relative path, creating folders on the way. */
export async function writeFile(dir: FileSystemDirectoryHandle, path: string, data: Blob | string): Promise<void> {
  const parts = splitPath(path);
  const name = parts.pop();
  if (!name) throw new Error(`Invalid path ${path}`);
  const parent = await getSubdirectory(dir, parts.join('/'), true);
  if (!parent) throw new Error(`Cannot create folder for ${path}`);
  const writable = await (await parent.getFileHandle(name, { create: true })).createWritable();
  await writable.write(data);
  await writable.close();
}

/** Relative path of a handle inside `dir`, or null if it lies outside. */
export async function relativePath(dir: FileSystemDirectoryHandle, handle: FileSystemHandle): Promise<string | null> {
  const parts = await dir.resolve(handle);
  return parts ? parts.join('/') : null;
}

/** Folder and file names that work on Windows: no reserved characters, no trailing dots. */
export function safeName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\p{Cc}/gu, '')
    .trim()
    .replace(/[. ]+$/, '');
  return cleaned || 'Kampagne';
}

/**
 * File name for downloads: some browsers drop names with umlauts, so they are spelled out
 * ("Nebelküste" → "Nebelkueste") and other special characters removed.
 */
export function downloadName(name: string): string {
  const spelled = safeName(name)
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return spelled || 'Hearthbook';
}
