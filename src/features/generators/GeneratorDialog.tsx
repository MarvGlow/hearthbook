import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '../../core/ui/Dialog';
import { GENERATOR_TABS, useUi, type GeneratorTab } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { LootGenerator, type LootState } from './LootGenerator';
import { NpcGenerator, type NpcState } from './NpcGenerator';
import { TablesPanel } from './TablesPanel';
import './generators.css';

/**
 * ZG1–ZG3, ZG5: loot, people and random tables in one dialog, reachable while preparing, at the table and
 * in the recap. Results live here, so closing the dialog does not lose them.
 */
export function GeneratorDialog() {
  const { t } = useTranslation();
  const { profile } = useCampaign();
  const tab = useUi((s) => s.generatorTab);
  const setTab = useUi((s) => s.setGeneratorTab);
  const [loot, setLoot] = useState<LootState | null>(null);
  const [npc, setNpc] = useState<NpcState | null>(null);
  const lootDef = profile?.generators?.loot;
  const npcDef = profile?.generators?.npc;

  return (
    <Dialog
      open={tab !== null}
      onClose={() => setTab(null)}
      title={t('generators.title')}
      wide
      className="generators"
      actions={
        <button type="button" className="button" onClick={() => setTab(null)}>
          {t('common.close')}
        </button>
      }
    >
      <div className="row" role="group" aria-label={t('generators.title')}>
        {GENERATOR_TABS.map((key: GeneratorTab) => (
          <button key={key} type="button" className="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {t(`generators.tab.${key}`)}
          </button>
        ))}
      </div>
      {tab === 'loot' && lootDef && <LootGenerator def={lootDef} state={loot} onChange={setLoot} />}
      {tab === 'npc' && npcDef && <NpcGenerator def={npcDef} state={npc} onChange={setNpc} />}
      {tab === 'tables' && <TablesPanel />}
    </Dialog>
  );
}
