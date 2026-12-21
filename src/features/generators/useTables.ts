import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Id, RandomTable } from '../../core/model/types';
import { isProfileTable, profileTables, type RollContext } from '../../core/tables/tables';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import type { TableHome } from './tableRepo';

export interface KnownTables {
  campaign: RandomTable[];
  library: RandomTable[];
  profile: RandomTable[];
  /** Own tables first, so their names win over the profile's. */
  all: RandomTable[];
  context: RollContext;
}

/** Random tables of the open campaign, its library and its profile (ZG1). */
export function useTables(): KnownTables {
  const { i18n } = useTranslation();
  const { campaign, library, profile } = useCampaign();
  const language = i18n.language;
  return useMemo(() => {
    const own = campaign.tables ?? [];
    const shared = library?.tables ?? [];
    const bundled = profileTables(profile, language);
    const all = [...own, ...shared, ...bundled];
    const byId = new Map(all.map((t) => [t.id, t]));
    return { campaign: own, library: shared, profile: bundled, all, context: { lookup: (id) => byId.get(id), language } };
  }, [campaign.tables, library?.tables, profile, language]);
}

/** Where a table is stored; null for tables of the profile, which cannot be changed. */
export function useTableHome(): (id: Id) => TableHome | null {
  const { campaign } = useCampaign();
  return (id) => {
    if (isProfileTable(id)) return null;
    return campaign.tables?.some((t) => t.id === id)
      ? { kind: 'campaign', campaignId: campaign.id }
      : { kind: 'library', profileId: campaign.profileId };
  };
}

/** Adds a result to the last rolls in the dice bar (ZG5). */
export function recordRoll(name: string, resultText: string): void {
  useUi.getState().addRoll({ formula: name, parts: [], total: 0, at: new Date().toISOString(), resultText });
}
