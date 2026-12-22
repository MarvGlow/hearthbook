import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../core/i18n';
import { App } from '../../App';
import { db } from '../../core/db/database';
import type { MixedSound, MusicScene } from '../../core/model/types';
import { buildMusicScene, buildTrack } from '../../core/music/music';
import { useUi } from '../../core/ui/store';
import { audible, installFakeAudio } from '../../test/audio';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { addScene, createSession, setCurrentScene } from '../sessions/sessionRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import { buildPackage, readPackage } from '../transfer/package';
import { buildPlayerPackageFile } from '../transfer/playerPackage';
import { addMusicScene, deleteMusicScene, moveTrack, setSceneMusic, updateSound } from './musicRepo';
import { useMusic } from './musicStore';

/** The campaign folder: every file exists. */
vi.mock('../media/mediaRepo', async (original) => ({
  ...(await original<typeof import('../media/mediaRepo')>()),
  getCampaignFolder: () => Promise.resolve({ name: 'Nebelkueste' }),
  loadMedia: (_campaign: string, path: string) => Promise.resolve({ status: 'ok', blob: { type: path } }),
}));

const mixed = (path: string, volume = 0.5): MixedSound => ({ ...buildTrack(path), volume });

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const harbor: MusicScene = {
    ...buildMusicScene('Hafen am Morgen'),
    tracks: [buildTrack('hafen.mp3'), buildTrack('kai.mp3')],
    layers: [mixed('regen.ogg'), mixed('moewen.ogg')],
    effects: [mixed('glocke.wav')],
  };
  const fight: MusicScene = { ...buildMusicScene('Kampf'), tracks: [buildTrack('kampf.mp3')] };
  await addMusicScene(campaign.id, harbor);
  await addMusicScene(campaign.id, fight);
  const session = await createSession(campaign.id);
  const scenes = [];
  for (const title of ['Ankunft', 'Gespräch', 'Überfall']) scenes.push(await addScene(session.id, title));
  await setSceneMusic(session.id, scenes[0]!.id, harbor.id);
  await setSceneMusic(session.id, scenes[2]!.id, fight.id);
  await setCurrentScene(session.id, scenes[0]!.id);
  return { campaign, session, scenes, harbor, fight };
}

const stored = async (id: string) => (await db.campaigns.get(id))!.music!;

beforeEach(async () => {
  installFakeAudio();
  await resetDatabase();
  useUi.getState().closeCampaign();
});

afterEach(() => {
  useMusic.getState().close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('storing music', () => {
  it('moves tracks, changes and removes sounds', async () => {
    const { campaign, harbor } = await seed();
    await moveTrack(campaign.id, harbor.id, harbor.tracks[1]!.id, -1);
    await updateSound(campaign.id, harbor.id, 'layers', harbor.layers[0]!.id, { volume: 0.1 });
    await updateSound(campaign.id, harbor.id, 'layers', harbor.layers[1]!.id, null);
    const after = (await stored(campaign.id))[0]!;
    expect(after.tracks.map((x) => x.name)).toEqual(['kai', 'hafen']);
    expect(after.layers).toMatchObject([{ name: 'regen', volume: 0.1 }]);
  });

  it('takes a deleted music scene off its scenes', async () => {
    const { campaign, session, harbor, fight } = await seed();
    await deleteMusicScene(campaign.id, harbor.id);
    expect((await db.sessions.get(session.id))!.scenes.map((s) => s.musicSceneId)).toEqual([undefined, undefined, fight.id]);
  });

  it('keeps music in the campaign file and a copy, but never puts sound files or music into packages', async () => {
    const { campaign, fight } = await seed();
    const file = await buildCampaignFile(campaign.id);
    const { zip, missing } = await buildPackage(file, campaign.id, async (b) => b);
    expect(missing).toEqual([]);
    const parsedPackage = readPackage(zip);
    if (!parsedPackage.ok) throw new Error('package');
    expect(parsedPackage.media.size).toBe(0);
    const parsed = parseCampaignFile(serialize(file));
    if (!parsed.ok) throw new Error('not parsed');
    const copyId = await importCampaignFile(parsed.file, 'copy');
    expect(await stored(copyId)).toEqual(await stored(campaign.id));
    const [session] = await db.sessions.where('campaignId').equals(copyId).toArray();
    expect(session!.scenes[2]!.musicSceneId).toBe(fight.id);
    expect(serialize(await buildPlayerPackageFile(campaign.id, []))).not.toContain('kampf.mp3');
  });
});

describe('at the table', () => {
  async function open() {
    const seeded = await seed();
    useUi.getState().openCampaign(seeded.campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Am Tisch' }));
    const control = await screen.findByRole('group', { name: 'Musik' });
    await within(control).findByRole('button', { name: 'Hafen am Morgen' });
    return { ...seeded, control };
  }
  const toScene = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }));

  it('stays silent until play, then follows the scenes', async () => {
    const { control } = await open();
    expect(audible()).toEqual([]);
    await userEvent.click(within(control).getByRole('button', { name: 'Abspielen' }));
    await waitFor(() => expect(audible().sort()).toEqual(['hafen.mp3', 'moewen.ogg', 'regen.ogg']));

    // A scene without music changes nothing.
    await toScene(/2\. Gespräch/);
    await screen.findByRole('heading', { name: 'Gespräch' });
    expect(audible()).not.toContain('kampf.mp3');

    // The next one crossfades: both sound for a while.
    await toScene(/3\. Überfall/);
    await waitFor(() => expect(audible()).toContain('kampf.mp3'));
    expect(audible()).toContain('hafen.mp3');
    expect(within(control).getByRole('button', { name: 'Kampf' })).toBeInTheDocument();
    await waitFor(() => expect(audible()).toEqual(['kampf.mp3']), { timeout: 4000 });
  });

  it('only selects the music of a scene while it is silent', async () => {
    const { control } = await open();
    await toScene(/3\. Überfall/);
    await within(control).findByRole('button', { name: 'Kampf' });
    expect(audible()).toEqual([]);
  });

  it('changes the volume of a layer only for now, and plays effects', async () => {
    const { control, campaign } = await open();
    await userEvent.click(within(control).getByRole('button', { name: 'Hafen am Morgen' }));
    await userEvent.click(within(control).getByRole('button', { name: 'regen' }));
    expect(within(control).getByRole('slider', { name: 'Lautstärke: regen' })).toHaveValue('0');
    fireEvent.change(within(control).getByRole('slider', { name: 'Lautstärke: moewen' }), { target: { value: '90' } });
    expect(within(control).getByRole('slider', { name: 'Lautstärke: moewen' })).toHaveValue('90');
    expect((await stored(campaign.id))[0]!.layers.map((l) => l.volume)).toEqual([0.5, 0.5]);
    fireEvent.change(within(control).getByRole('slider', { name: 'Lautstärke: glocke' }), { target: { value: '15' } });
    expect((await stored(campaign.id))[0]!.effects[0]!.volume).toBe(0.5);
    await userEvent.click(within(control).getByRole('button', { name: 'glocke' }));
    await waitFor(() => expect(audible()).toEqual(['glocke.wav']));
  });

  it('can be stopped outside the table and ends with the campaign', async () => {
    const { control } = await open();
    await userEvent.click(within(control).getByRole('button', { name: 'Abspielen' }));
    await waitFor(() => expect(audible()).toContain('hafen.mp3'));
    await userEvent.click(screen.getByRole('button', { name: 'Nachbereiten' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /← Kampagnen/ }));
    await waitFor(() => expect(audible()).toEqual([]));
  });
});

describe('preparing', () => {
  it('creates a music scene and saves a changed volume', async () => {
    const { campaign } = await seed();
    useUi.getState().openCampaign(campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Musik' }));
    const slider = await screen.findByRole('slider', { name: 'Lautstärke: regen' });
    fireEvent.change(slider, { target: { value: '20' } });
    await waitFor(async () => expect((await stored(campaign.id))[0]!.layers[0]!.volume).toBe(0.2));
    await userEvent.type(screen.getByRole('textbox', { name: 'Name der neuen Musik-Szene' }), 'Taverne{Enter}');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name der Musik-Szene' })).toHaveValue('Taverne'));
    expect(await stored(campaign.id)).toHaveLength(3);
  });

  it('assigns music to a scene of the session', async () => {
    const { campaign, session, fight } = await seed();
    useUi.getState().openCampaign(campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sitzung planen' }));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Musik dieser Szene' }), fight.id);
    await waitFor(async () => expect((await db.sessions.get(session.id))!.scenes[0]!.musicSceneId).toBe(fight.id));
  });
});
