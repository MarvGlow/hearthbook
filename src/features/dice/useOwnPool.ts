import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { blockValueFor } from '../../core/model/blocks';
import type { Entry } from '../../core/model/types';
import { poolBlocks } from '../../core/profiles/poolTests';
import { localize } from '../../core/profiles/registry';
import type { BlockDef } from '../../core/profiles/types';
import { useOptionalCampaign } from '../campaign/CampaignContext';

export interface PoolValue {
  key: string;
  label: string;
  level: number;
}

/** The own character's styles and skills in player mode, for filling the dice pool; null everywhere else. */
export function useOwnPool(): { styles: PoolValue[]; skills: PoolValue[] } | null {
  const data = useOptionalCampaign();
  const { i18n } = useTranslation();
  return useMemo(() => {
    if (data?.campaign.role !== 'player' || !data.campaign.characterId) return null;
    const blocks = poolBlocks(data.profile);
    const character = data.byId.get(data.campaign.characterId);
    if (!blocks || !character) return null;
    return { styles: levels(character, blocks.styles, i18n.language), skills: blocks.skills ? levels(character, blocks.skills, i18n.language) : [] };
  }, [data, i18n.language]);
}

function levels(character: Entry, def: BlockDef, language: string): PoolValue[] {
  const value = blockValueFor(character.blocks, def);
  const stored = new Map(value.kind === 'values' ? value.items.map((i) => [i.key, Number.parseInt(String(i.value), 10)]) : []);
  return (def.items ?? []).map((i) => ({ key: i.key, label: localize(i.label, language), level: Math.max(0, stored.get(i.key) || 0) }));
}
