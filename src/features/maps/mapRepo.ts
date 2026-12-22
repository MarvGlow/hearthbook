import { db } from '../../core/db/database';
import { nowIso } from '../../core/model/ids';
import type { CampaignMap, Id, MapLayer, MapPin } from '../../core/model/types';
import { saving } from '../../core/ui/saveStatus';

/** Reads the maps of a campaign, lets `change` make a new list and writes it back in one transaction. */
async function mutateMaps(campaignId: Id, change: (maps: CampaignMap[]) => CampaignMap[]): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
      await db.campaigns.update(campaignId, { maps: change(campaign.maps ?? []), updatedAt: nowIso() });
    }),
  );
}

export const addMap = (campaignId: Id, map: CampaignMap): Promise<void> => mutateMaps(campaignId, (maps) => [...maps, map]);

/** `change` gets the stored map, so quick changes after each other never overwrite one another. */
export function updateMap(campaignId: Id, id: Id, change: (map: CampaignMap) => CampaignMap): Promise<void> {
  return mutateMaps(campaignId, (maps) => maps.map((m) => (m.id === id ? { ...change(m), updatedAt: nowIso() } : m)));
}

export function updateLayer(campaignId: Id, mapId: Id, layerId: Id, patch: Partial<MapLayer>): Promise<void> {
  return updateMap(campaignId, mapId, (m) => ({ ...m, layers: m.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)) }));
}

export function moveLayer(campaignId: Id, mapId: Id, layerId: Id, by: 1 | -1): Promise<void> {
  return updateMap(campaignId, mapId, (m) => {
    const from = m.layers.findIndex((l) => l.id === layerId);
    const layer = m.layers[from];
    if (!layer || !m.layers[from + by]) return m;
    const layers = m.layers.filter((l) => l.id !== layerId);
    layers.splice(from + by, 0, layer);
    return { ...m, layers };
  });
}

/** Deletes a layer with its pins. */
export function deleteLayer(campaignId: Id, mapId: Id, layerId: Id): Promise<void> {
  return updateMap(campaignId, mapId, (m) =>
    m.layers.length < 2
      ? m
      : { ...m, layers: m.layers.filter((l) => l.id !== layerId), pins: m.pins.filter((p) => p.layerId !== layerId) },
  );
}

export function updatePin(campaignId: Id, mapId: Id, pinId: Id, patch: Partial<MapPin>): Promise<void> {
  return updateMap(campaignId, mapId, (m) => ({ ...m, pins: m.pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p)) }));
}

/** Deletes a map and takes it off every scene. Its image files stay in the campaign folder. */
export async function deleteMap(campaignId: Id, id: Id): Promise<void> {
  await db.transaction('rw', db.campaigns, db.sessions, async () => {
    await mutateMaps(campaignId, (maps) => maps.filter((m) => m.id !== id));
    await db.sessions
      .where('campaignId')
      .equals(campaignId)
      .modify((session) => {
        for (const scene of session.scenes) if (scene.mapIds) scene.mapIds = scene.mapIds.filter((m) => m !== id);
      });
  });
}
