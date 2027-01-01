import { useEffect, useState } from 'react';
import { useCampaign } from '../campaign/CampaignContext';
import { loadTurn, saveTurn } from './playerRepo';
import { emptyTurn, turnSlots, type TurnSlot, type TurnState } from './turn';

export interface Turn {
  state: TurnState;
  slots: TurnSlot[];
  update: (next: TurnState) => void;
}

/** The own turn (SP3), shared by the action tracker and the action cards. */
export function useTurn(): Turn {
  const { campaign, profile } = useCampaign();
  const [state, setState] = useState<TurnState>(emptyTurn);

  useEffect(() => {
    let cancelled = false;
    void loadTurn(campaign.id).then((stored) => {
      if (!cancelled) setState(stored);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign.id]);

  return {
    state,
    slots: turnSlots(profile, state.extra),
    update: (next) => {
      setState(next);
      void saveTurn(campaign.id, next);
    },
  };
}
