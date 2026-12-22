import { requestAccess } from '../../core/fs/folderAccess';
import type { Rect } from '../../core/maps/maps';
import { cutOut, playerImageLayers } from '../../core/maps/maps';
import type { CampaignMap, Id, MediaRef } from '../../core/model/types';
import { addInternally, copyIntoFolder, getCampaignFolder, loadMedia } from '../media/mediaRepo';
import { drawFog } from './fogCanvas';

export const MAP_FOLDER = 'medien/karten';
/** Browsers on tablets refuse canvases above 16.7 million pixels. */
export const MAX_CANVAS_SIDE = 4096;
/** Same limit as other images in packages (X2). */
const PLAYER_MAP_SIDE = 2048;
/** Behind transparent parts of an image when it becomes a JPEG. */
const PAPER = '#ffffff';

export async function decodeImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    // The decoded picture stays usable without its URL.
    URL.revokeObjectURL(url);
  }
}

export async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
  const image = await decodeImage(blob);
  return { width: image.naturalWidth || 1000, height: image.naturalHeight || 1000 };
}

export function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');
  return { canvas, ctx };
}

export function canvasBlob(canvas: HTMLCanvasElement, type: 'image/jpeg' | 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image could not be written'))), type, 0.9);
  });
}

/** Where an image of a layer lies on a map of the given size: whole picture, centered, never stretched. */
export function placeImage(image: { width: number; height: number }, map: { width: number; height: number }): Rect {
  const scale = Math.min(map.width / image.width, map.height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  return { x: (map.width - w) / 2, y: (map.height - h) / 2, w, h };
}

/** Stores an image the app made (PDF page, cut-out) in the campaign folder, or inside the app without one. */
export async function storeMapImage(campaignId: Id, file: File): Promise<string> {
  const folder = await getCampaignFolder(campaignId);
  if (folder && (await requestAccess(folder))) return copyIntoFolder(folder, file, MAP_FOLDER);
  return addInternally(campaignId, file, 'map', MAP_FOLDER);
}

/** KA2: cuts a part out of every layer and stores the pictures as files of their own. */
export async function makeCutOut(campaignId: Id, map: CampaignMap, rect: Rect, name: string): Promise<CampaignMap> {
  // Ask while the click still counts, before the slow work.
  const folder = await getCampaignFolder(campaignId);
  if (folder) await requestAccess(folder);
  const images = new Map<Id, MediaRef>();
  let size: { width: number; height: number } | undefined;
  for (const layer of map.layers) {
    if (!layer.image) continue;
    const loaded = await loadMedia(campaignId, layer.image.path);
    if (loaded.status !== 'ok') throw new Error(layer.image.path);
    const image = await decodeImage(loaded.blob);
    const natural = { width: image.naturalWidth, height: image.naturalHeight };
    // Work in the pixels of this picture, so the part stays as sharp as it was.
    const sharp = Math.max(natural.width / map.width, natural.height / map.height);
    const limit = MAX_CANVAS_SIDE / Math.max(rect.w * map.width, rect.h * map.height);
    const scale = Math.min(sharp, limit);
    const whole = { width: map.width * scale, height: map.height * scale };
    const { canvas, ctx } = makeCanvas(rect.w * whole.width, rect.h * whole.height);
    const transparent = /png|webp|svg|gif|avif/.test(loaded.blob.type);
    const place = placeImage(natural, whole);
    ctx.drawImage(image, place.x - rect.x * whole.width, place.y - rect.y * whole.height, place.w, place.h);
    const blob = await canvasBlob(canvas, transparent ? 'image/png' : 'image/jpeg');
    const file = new File([blob], `${name}.${transparent ? 'png' : 'jpg'}`, { type: blob.type });
    const { width, height } = canvas;
    images.set(layer.id, { path: await storeMapImage(campaignId, file), kind: 'map', width, height });
    size ??= { width, height };
  }
  return cutOut(map, rect, name, size ?? { width: rect.w * map.width, height: rect.h * map.height }, images);
}

export const playerMapPath = (mapId: Id) => `${MAP_FOLDER}/spieler-${mapId}.jpg`;

/** The players' version as one flat picture; covered areas are painted over for good (X5). */
export async function renderPlayerMap(campaignId: Id, map: CampaignMap): Promise<{ blob: Blob } | { missing: string[] }> {
  const layers = playerImageLayers(map);
  const pictures: HTMLImageElement[] = [];
  const missing: string[] = [];
  for (const layer of layers) {
    const loaded = await loadMedia(campaignId, layer.image.path);
    if (loaded.status === 'ok') pictures.push(await decodeImage(loaded.blob));
    else missing.push(layer.image.path);
  }
  if (missing.length > 0 || pictures.length === 0) return { missing };
  const scale = Math.min(1, PLAYER_MAP_SIDE / Math.max(map.width, map.height));
  const { canvas, ctx } = makeCanvas(map.width * scale, map.height * scale);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const picture of pictures) {
    const place = placeImage({ width: picture.naturalWidth, height: picture.naturalHeight }, canvas);
    ctx.drawImage(picture, place.x, place.y, place.w, place.h);
  }
  if (map.fog) {
    const fog = makeCanvas(canvas.width, canvas.height);
    drawFog(fog.ctx, map.fog, canvas.width, canvas.height);
    ctx.drawImage(fog.canvas, 0, 0);
  }
  return { blob: await canvasBlob(canvas, 'image/jpeg') };
}
