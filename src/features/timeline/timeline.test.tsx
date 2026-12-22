import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import '../../core/i18n';
import { App } from '../../App';
import { defaultCalendar } from '../../core/calendar/calendar';
import { db } from '../../core/db/database';
import { linkMarker } from '../../core/links/richText';
import type { CampaignCalendar, GameDate } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { buildEvent, buildTimeline, filterTimeline, itemsOn, sessionSpans } from '../../core/timeline/timeline';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign, updateCampaign } from '../campaigns/campaignRepo';
import { createEntry, deleteEntry, fromRecord } from '../entries/entryRepo';
import { acceptNote, addLiveNote, addScene, createSession, updateRecap } from '../sessions/sessionRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import { buildPlayerPackageFile } from '../transfer/playerPackage';
import { addEvent, advanceSession, setSessionStart, setSessionToday, setTimeText, updateEvent } from './timelineRepo';

const profile = getProfile('dnd-2024');
const calendar: CampaignCalendar = {
  ...defaultCalendar(profile, 'de'),
  startYear: 312,
  months: [
    { id: 'nebel', name: 'Nebelmond', days: 30 },
    { id: 'dunkel', name: 'Dunkelmond', days: 30 },
  ],
};
const on = (day: number, month = 'nebel'): GameDate => ({ kind: 'months', year: 312, month, day });

beforeEach(async () => {
  await resetDatabase();
  useUi.getState().closeCampaign();
});

/** Three sessions: the first with an accepted change about Merla, the last not played yet. */
async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  await updateCampaign(campaign.id, { calendar });
  const merla = await createEntry(campaign.id, profile, { type: 'person', name: 'Merla' });
  const sessions = [];
  for (let i = 0; i < 3; i++) sessions.push(await createSession(campaign.id));
  const [first, second, third] = sessions as [(typeof sessions)[0], (typeof sessions)[0], (typeof sessions)[0]];
  const scene = await addScene(first.id, 'Ankunft');
  const note = await addLiveNote(first.id, scene.id, `${linkMarker(merla.id)} schuldet der Gruppe einen Gefallen`);
  await acceptNote(first.id, note!.id, merla.id, 'verschuldet');
  await addLiveNote(first.id, scene.id, 'Nicht übernommen');
  await updateRecap(second.id, { previously: 'Die Glocke schweigt.' });
  return { campaign, merla, first, second, third };
}

const load = async (campaignId: string) => {
  const sessions = await db.sessions.where('campaignId').equals(campaignId).toArray();
  const campaign = (await db.campaigns.get(campaignId))!;
  const entries = (await db.entries.where('campaignId').equals(campaignId).toArray()).map(fromRecord);
  return { sessions, campaign, entries, timeline: buildTimeline(calendar, sessions, campaign.events ?? [], entries) };
};

describe('dates of sessions', () => {
  it('go on where the last session ended', async () => {
    const { campaign, first, second, third } = await seed();
    await setSessionStart(first.id, calendar, on(29));
    await Promise.all([advanceSession(first.id, calendar, on(29)), advanceSession(first.id, calendar, on(29))]);
    const spans = sessionSpans(calendar, (await load(campaign.id)).sessions);
    expect(spans.get(first.id)).toEqual({ start: on(29), end: on(1, 'dunkel') });
    expect(spans.get(second.id)).toEqual({ start: on(1, 'dunkel'), end: on(1, 'dunkel') });
    // The next day in a session without its own date keeps the day it began.
    await advanceSession(second.id, calendar, on(1, 'dunkel'));
    const after = sessionSpans(calendar, (await load(campaign.id)).sessions);
    expect(after.get(second.id)).toEqual({ start: on(1, 'dunkel'), end: on(2, 'dunkel') });
    expect(after.get(third.id)?.start).toEqual(on(2, 'dunkel'));
  });

  it('are not guessed for sessions whose time was written as text', async () => {
    const { campaign, first, second, third } = await seed();
    await setSessionStart(first.id, calendar, on(5));
    await updateRecap(second.id, { timeText: '14. → 15. Nebelmond' });
    const spans = sessionSpans(calendar, (await load(campaign.id)).sessions);
    expect([spans.has(first.id), spans.has(second.id), spans.has(third.id)]).toEqual([true, false, false]);
  });

  it('stay when a note about the time is added', async () => {
    const { campaign, first, second } = await seed();
    await setSessionStart(first.id, calendar, on(5));
    await setTimeText(second.id, 'drei Tage Rast', on(5));
    expect(sessionSpans(calendar, (await load(campaign.id)).sessions).get(second.id)?.start).toEqual(on(5));
  });

  it('never end before they begin', async () => {
    const { first } = await seed();
    await setSessionToday(first.id, calendar, on(10), undefined);
    await setSessionToday(first.id, calendar, on(12), on(10));
    await setSessionStart(first.id, calendar, on(20));
    expect(await db.sessions.get(first.id)).toMatchObject({ gameDate: on(20) });
    expect((await db.sessions.get(first.id))!.gameDateEnd).toBeUndefined();
    await setSessionToday(first.id, calendar, on(3), on(20));
    expect((await db.sessions.get(first.id))!.gameDate).toEqual(on(3));
  });
});

describe('timeline', () => {
  async function withEvents() {
    const seeded = await seed();
    const { campaign, merla, first } = seeded;
    await setSessionStart(first.id, calendar, on(14));
    await setSessionToday(first.id, calendar, on(16), on(14));
    const war = buildEvent('Der Glockenkrieg', { ...on(1), year: 280 } as GameDate);
    const bell = buildEvent('Der Kult läutet die Glocke', on(20));
    const loose = buildEvent('Irgendwann');
    for (const event of [bell, loose, war]) await addEvent(campaign.id, event);
    await updateEvent(campaign.id, bell.id, { planned: true, text: `${linkMarker(merla.id)} wird gewarnt` });
    return { ...seeded, war, bell, loose };
  }

  it('orders events and sessions and shows accepted changes', async () => {
    const { campaign, first, second, third, war, bell, loose } = await withEvents();
    const { timeline } = await load(campaign.id);
    expect(timeline.items.map((i) => i.id)).toEqual([war.id, first.id, second.id, third.id, bell.id]);
    expect(timeline.undated.map((e) => e.id)).toEqual([loose.id]);
    const session = timeline.items[1];
    expect(session?.kind === 'session' && session.changes).toMatchObject([{ status: 'verschuldet' }]);
    expect(itemsOn(calendar, timeline, on(15)).map((i) => i.id)).toEqual([first.id]);
  });

  it('filters by an entry', async () => {
    const { campaign, merla, first, bell } = await withEvents();
    const filtered = filterTimeline((await load(campaign.id)).timeline, merla.id);
    expect(filtered.items.map((i) => i.id)).toEqual([first.id, bell.id]);
    expect(filtered.undated).toEqual([]);
  });

  it('keeps the name of a deleted entry in events', async () => {
    const { campaign, merla, bell } = await withEvents();
    await deleteEntry(merla.id);
    const events = (await db.campaigns.get(campaign.id))!.events!;
    expect(events.find((e) => e.id === bell.id)!.text).toEqual({ text: 'Merla wird gewarnt', links: [] });
  });

  it('survives export and import as a copy, and stays out of player packages', async () => {
    const { campaign, merla } = await withEvents();
    const parsed = parseCampaignFile(serialize(await buildCampaignFile(campaign.id)));
    if (!parsed.ok) throw new Error('not parsed');
    const copy = await load(await importCampaignFile(parsed.file, 'copy'));
    expect(copy.campaign.calendar).toEqual(calendar);
    expect(copy.sessions.find((s) => s.number === 1)).toMatchObject({ gameDate: on(14), gameDateEnd: on(16) });
    const bell = copy.campaign.events!.find((e) => e.planned)!;
    expect(bell.text.links).toEqual([copy.entries[0]!.id]);
    expect(bell.text.links).not.toEqual([merla.id]);
    expect(serialize(await buildPlayerPackageFile(campaign.id, [merla.id]))).not.toContain('Glocke');
  });
});

describe('in the app', () => {
  const open = (id: string) => {
    useUi.getState().openCampaign(id);
    render(<App notice={false} />);
  };
  const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));

  it('sets up own months, adds an event and shows it in the month', async () => {
    const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
    await createSession(campaign.id);
    open(campaign.id);
    await click('Zeitleiste');
    await click('Kalender einrichten');
    await click('12 Monate zu 30 Tagen');
    const first = await screen.findByDisplayValue('Frostmond');
    await userEvent.clear(first);
    await userEvent.type(first, 'Nebelmond{Enter}');
    await waitFor(async () => expect((await db.campaigns.get(campaign.id))!.calendar!.months[0]!.name).toBe('Nebelmond'));
    await click('Fertig');
    await click('Monat');
    await click('3. Nebelmond 1 auswählen');
    const context = screen.getByRole('complementary', { name: /./ });
    await userEvent.type(within(context).getByRole('textbox', { name: 'Titel des neuen Ereignisses' }), 'Flut{Enter}');
    const month = await screen.findByRole('table', { name: 'Nebelmond 1' });
    expect(await within(month).findByRole('button', { name: 'Flut' })).toBeInTheDocument();
    expect((await db.campaigns.get(campaign.id))!.events).toMatchObject([{ title: 'Flut', date: { year: 1, day: 3 } }]);
  });

  it('moves to the next phase at the table in Wilderfeast', async () => {
    const campaign = await createCampaign({ name: 'Bitterbach', profileId: 'wilderfeast', role: 'gm' });
    await createSession(campaign.id);
    open(campaign.id);
    await click('Am Tisch');
    const control = await screen.findByRole('group', { name: 'Spieldatum' });
    await userEvent.click(within(control).getByRole('button', { name: 'Spieldatum' }));
    await userEvent.click(within(control).getByRole('button', { name: 'Datum festlegen' }));
    await userEvent.click(await within(control).findByRole('button', { name: 'Nächste Phase' }));
    expect(await within(control).findByRole('button', { name: 'Frühling, Jahr 1 · Reise 1 · Jagd' })).toBeInTheDocument();
  });

  it('picks the date in the recap and keeps what was written before', async () => {
    const campaign = await createCampaign({ name: 'Haus am Kanal', profileId: 'cthulhu', role: 'gm' });
    const session = await createSession(campaign.id);
    await updateRecap(session.id, { timeText: 'Mitte März' });
    open(campaign.id);
    await click('Nachbereiten');
    expect(await screen.findByDisplayValue('Mitte März')).toBeInTheDocument();
    await click('Datum festlegen');
    const start = await screen.findByLabelText('Beginn der Sitzung', { selector: 'input' });
    fireEvent.change(start, { target: { value: '1925-03-14' } });
    fireEvent.blur(start);
    await waitFor(async () => expect((await db.sessions.get(session.id))!.gameDate).toEqual({ kind: 'gregorian', year: 1925, month: 3, day: 14 }));
    await click('Vorbereiten');
    await click('Zeitleiste');
    expect(await screen.findByText('14. März 1925')).toBeInTheDocument();
    expect(screen.getByText('Mitte März')).toBeInTheDocument();
  });
});
