import type { BlockDef } from '../../../core/profiles/types';
import { useLocalize } from '../../../core/profiles/useLocalize';
import { GlossaryText } from '../../glossary/GlossaryText';

/** Abilities every entry of the type has (profile `common`), unless the entry has its own of the same name. */
export function CommonAbilities({ def, own }: { def: BlockDef; own: { name: string }[] }) {
  const lt = useLocalize();
  const names = new Set(own.map((item) => item.name.trim().toLowerCase()));
  const shown = (def.common ?? []).filter((ability) => !names.has(lt(ability.name).toLowerCase()));
  return shown.map((ability) => (
    <p key={ability.key} className="block-view__ability">
      <strong>{lt(ability.name)}</strong>
      {ability.cost ? <span className="muted"> ({lt(ability.cost)})</span> : null}. <GlossaryText text={lt(ability.text)} />
    </p>
  ));
}
