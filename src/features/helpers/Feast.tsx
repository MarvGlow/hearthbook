import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Scene } from '../../core/model/types';
import { Dialog } from '../../core/ui/Dialog';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { compareFeast } from './feast';
import type { SceneHelperProps } from './registry';
import './helpers.css';

/** R7: monster against Wilder — where does the monster have more levels? */
export function FeastWilderfeast({ scene }: SceneHelperProps) {
  const { t, i18n } = useTranslation();
  const { byId, entries } = useCampaign();
  const titleId = useId();
  const monsters = pinnedMonsters(scene, byId);
  const wilders = entries.filter((e) => e.type === 'player-character' && !e.archived).sort((a, b) => a.name.localeCompare(b.name));
  const [monsterId, setMonsterId] = useState<string>('');
  const [wilderId, setWilderId] = useState<string>('');
  const [open, setOpen] = useState(false);
  const monster = monsters.find((m) => m.id === monsterId) ?? monsters[0];
  const wilder = wilders.find((w) => w.id === wilderId) ?? wilders[0];

  return (
    <section className="stack encounter" aria-labelledby={titleId}>
      <h2 id={titleId} className="label">
        {t('feast.title')}
      </h2>
      {!monster || !wilder ? (
        <p className="muted small">{t('feast.empty')}</p>
      ) : (
        <button type="button" className="button button--small" onClick={() => setOpen(true)}>
          {t('feast.open')}
        </button>
      )}
      {monster && wilder && (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title={t('feast.title')}
          wide
          closeOnBackdrop
          actions={
            <button type="button" className="button" onClick={() => setOpen(false)}>
              {t('common.close')}
            </button>
          }
        >
          <div className="encounter__party">
            <label className="encounter__field">
              <span className="small muted">{t('feast.monster')}</span>
              <select className="select" value={monster.id} onChange={(e) => setMonsterId(e.target.value)}>
                {monsters.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="encounter__field">
              <span className="small muted">{t('feast.wilder')}</span>
              <select className="select" value={wilder.id} onChange={(e) => setWilderId(e.target.value)}>
                {wilders.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <FeastTable monster={monster} wilder={wilder} language={i18n.language} />
        </Dialog>
      )}
    </section>
  );
}

function pinnedMonsters(scene: Scene, byId: Map<string, KnownEntry>): KnownEntry[] {
  return scene.pinnedEntryIds
    .map((id) => byId.get(id))
    .filter((e): e is KnownEntry => e !== undefined && e.type === 'creature' && !e.archived);
}

function FeastTable({ monster, wilder, language }: { monster: KnownEntry; wilder: KnownEntry; language: string }) {
  const { t } = useTranslation();
  const { profile } = useCampaign();
  const result = compareFeast(monster, wilder, profile, language);
  const show = (n: number | undefined) => (n === undefined ? '–' : String(n));
  if (result.groups.length === 0 && result.monsterOnlyTraits.length === 0) return <p className="muted small">{t('feast.nothing')}</p>;
  return (
    <>
      <div className="feast__groups">
        {result.groups.map((group) => (
          <table key={group.key} className="feast">
            <caption className="label">{group.label}</caption>
            <thead>
              <tr>
                <th scope="col">{t('feast.name')}</th>
                <th scope="col">{monster.name}</th>
                <th scope="col">{wilder.name}</th>
              </tr>
            </thead>
            <tbody>
              {group.rows.map((row) => (
                <tr key={row.name} className={row.monsterAhead ? 'feast__ahead' : undefined}>
                  <th scope="row">{row.name}</th>
                  <td>
                    {show(row.monster)}
                    {row.monsterAhead && <span className="visually-hidden"> {t('feast.ahead')}</span>}
                  </td>
                  <td>{show(row.wilder)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      {result.monsterOnlyTraits.length > 0 && (
        <p className="small">
          <span className="label">{t('feast.onlyMonster')}</span> {result.monsterOnlyTraits.join(', ')}
        </p>
      )}
      <p className="muted small">{t('feast.hint')}</p>
    </>
  );
}
