import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { linkMarker } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry } from '../entries/entryRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import {
  acceptNote,
  addLiveNote,
  addScene,
  addThread,
  createSession,
  groupNotes,
  moveScene,
  pinEntry,
  rejectNote,
  reopenNote,
  setCurrentScene,
  setScenePlan,
  unpinEntry,
  updateSession,
} from './sessionRepo';

const dnd = getProfile('dnd-2024');

async function setup() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn' });
  const coin = await createEntry(campaign.id, dnd, { type: 'clue', name: 'Nasse Kultmünze' });
  const session = await createSession(campaign.id);
  return { campaign, merla, coin, session };
}

describe('sessions and scenes', () => {
  beforeEach(resetDatabase);

  it('numbers sessions and keeps scenes in order', async () => {
    const { campaign, session } = await setup();
    expect(session.number).toBe(1);
    expect((await createSession(campaign.id)).number).toBe(2);

    const a = await addScene(session.id, 'Ankunft im Hafen');
    const b = await addScene(session.id, 'Gasthaus Zum Treibholz');
    const c = await addScene(session.id, 'Im Schilf');
    await moveScene(session.id, c.id, -1);
    await moveScene(session.id, a.id, -1); // already first: nothing happens
    const stored = await db.sessions.get(session.id);
    expect(stored?.scenes.map((s) => s.id)).toEqual([a.id, c.id, b.id]);
  });

  it('pins entries and keeps plan links by id', async () => {
    const { session, merla, coin } = await setup();
    const scene = await addScene(session.id, 'Gasthaus');
    await setScenePlan(session.id, scene.id, `${linkMarker(merla.id)} bedient, wirkt nervös`);
    await pinEntry(session.id, scene.id, merla.id);
    await pinEntry(session.id, scene.id, coin.id);
    await pinEntry(session.id, scene.id, coin.id);
    await unpinEntry(session.id, scene.id, merla.id);
    const stored = (await db.sessions.get(session.id))?.scenes[0];
    expect(stored?.plan.links).toEqual([merla.id]);
    expect(stored?.pinnedEntryIds).toEqual([coin.id]);
  });

  it('marks a scene as played when it is opened at the table', async () => {
    const { session } = await setup();
    const scene = await addScene(session.id, 'Gasthaus');
    await setCurrentScene(session.id, scene.id);
    const stored = await db.sessions.get(session.id);
    expect(stored?.currentSceneId).toBe(scene.id);
    expect(stored?.scenes[0]?.playedAt).toBeTruthy();
  });
});

describe('live notes and recap', () => {
  beforeEach(resetDatabase);

  it('live notes never change entries by themselves', async () => {
    const { session, merla } = await setup();
    const scene = await addScene(session.id, 'Gasthaus');
    const before = await db.entries.get(merla.id);
    await addLiveNote(session.id, scene.id, `${linkMarker(merla.id)} flieht durch die Hintertür.`);
    expect(await addLiveNote(session.id, scene.id, '   ')).toBeNull();
    expect(await db.entries.get(merla.id)).toEqual(before);
    const stored = await db.sessions.get(session.id);
    expect(stored?.liveNotes).toHaveLength(1);
    expect(stored?.liveNotes[0]).toMatchObject({ state: 'open', sceneId: scene.id, text: { links: [merla.id] } });
  });

  it('groups notes by linked entry, loose notes under "Setting & Sonstiges"', async () => {
    const { session, merla, coin } = await setup();
    const scene = await addScene(session.id, 'Gasthaus');
    await addLiveNote(session.id, scene.id, `${linkMarker(merla.id)} flieht.`);
    await addLiveNote(session.id, scene.id, 'Der Nebel lichtet sich.');
    await addLiveNote(session.id, scene.id, `${linkMarker(coin.id)} von ${linkMarker(merla.id)} vergessen.`);
    const notes = (await db.sessions.get(session.id))!.liveNotes;
    const groups = groupNotes(notes);
    expect(groups.map((g) => g.entryId)).toEqual([undefined, merla.id, coin.id]);
    expect(groups[0]?.notes[0]?.text.text).toBe('Der Nebel lichtet sich.');
    // A link to a deleted entry does not make a group.
    expect(groupNotes(notes, (id) => id !== coin.id).map((g) => g.notes.length)).toEqual([1, 2]);
  });

  it('accept writes the history (with status), reject changes nothing, undo takes it back', async () => {
    const { session, coin } = await setup();
    const scene = await addScene(session.id, 'Gasthaus');
    const kept = (await addLiveNote(session.id, scene.id, `${linkMarker(coin.id)} von Brom eingesteckt.`))!;
    const dropped = (await addLiveNote(session.id, scene.id, `${linkMarker(coin.id)} glüht.`))!;

    const before = await db.entries.get(coin.id);
    await rejectNote(session.id, dropped.id);
    expect(await db.entries.get(coin.id)).toEqual(before);

    await acceptNote(session.id, kept.id, coin.id, ' bei Brom ');
    let entry = await db.entries.get(coin.id);
    expect(entry?.history).toHaveLength(1);
    expect(entry?.history[0]).toMatchObject({
      sessionId: session.id,
      sceneId: scene.id,
      text: kept.text.text,
      status: 'bei Brom',
      liveNoteId: kept.id,
    });
    expect(entry?.status).toBe('bei Brom');
    const states = (await db.sessions.get(session.id))?.liveNotes.map((n) => n.state);
    expect(states).toEqual(['accepted', 'rejected']);

    await reopenNote(session.id, kept.id);
    entry = await db.entries.get(coin.id);
    expect(entry?.history).toEqual([]);
    expect(entry?.status).toBeUndefined();
    expect((await db.sessions.get(session.id))?.liveNotes[0]?.state).toBe('open');
  });

  it('accepting a loose note only marks it', async () => {
    const { session } = await setup();
    const scene = await addScene(session.id, 'Hafen');
    const note = (await addLiveNote(session.id, scene.id, 'Der Hafen ist ausgestorben.'))!;
    await acceptNote(session.id, note.id);
    expect((await db.sessions.get(session.id))?.liveNotes[0]?.state).toBe('accepted');
  });
});

describe('sessions in the campaign file', () => {
  beforeEach(resetDatabase);

  async function played() {
    const data = await setup();
    const { campaign, session, merla } = data;
    const scene = await addScene(session.id, 'Gasthaus');
    await setScenePlan(session.id, scene.id, `${linkMarker(merla.id)} bedient`);
    await pinEntry(session.id, scene.id, merla.id);
    const note = (await addLiveNote(session.id, scene.id, `${linkMarker(merla.id)} flieht.`))!;
    await acceptNote(session.id, note.id, merla.id, 'geflohen');
    await updateSession(session.id, { situationNote: 'Regen, Gasthaus halb voll.' });
    await addThread(campaign.id, 'Wohin ist Merla geflohen?', session.id);
    const second = await createSession(campaign.id);
    await updateSession(second.id, { situationNote: 'Am Kai.' });
    return { ...data, scene, second };
  }

  it('round-trips sessions; situation only stays for the newest session', async () => {
    const { campaign, session } = await played();
    const before = await buildCampaignFile(campaign.id);
    expect(before.sessions.map((s) => s.number)).toEqual([1, 2]);
    expect(before.sessions[0]?.situationNote).toBeUndefined();
    expect(before.sessions[1]?.situationNote).toBe('Am Kai.');
    expect(before.campaign.sessionIds).toEqual(before.sessions.map((s) => s.id));

    const text = serialize(before);
    await resetDatabase();
    const parsed = parseCampaignFile(text);
    if (!parsed.ok) throw new Error('file refused');
    await importCampaignFile(parsed.file, 'replace');
    const after = await buildCampaignFile(campaign.id);
    expect(after.sessions).toEqual(before.sessions);
    expect(after.entries).toEqual(before.entries);
    expect((await db.sessions.get(session.id))?.liveNotes[0]?.state).toBe('accepted');
  });

  it('a copy rewrites session and entry ids everywhere', async () => {
    const { campaign } = await played();
    const file = await buildCampaignFile(campaign.id);
    const copyId = await importCampaignFile(file, 'copy');
    const copy = await buildCampaignFile(copyId);
    const merla = copy.entries.find((e) => e.name === 'Merla Dorn')!;
    const first = copy.sessions[0]!;
    expect(first.id).not.toBe(file.sessions[0]?.id);
    expect(first.scenes[0]?.pinnedEntryIds).toEqual([merla.id]);
    expect(first.scenes[0]?.plan.links).toEqual([merla.id]);
    expect(first.liveNotes[0]?.text.links).toEqual([merla.id]);
    expect(merla.history[0]?.sessionId).toBe(first.id);
    expect(copy.campaign.openThreads[0]?.createdInSession).toBe(first.id);
  });
});
