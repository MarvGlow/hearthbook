import type { BlockDef } from '../../../core/profiles/types';
import { useLocalize } from '../../../core/profiles/useLocalize';
import { GlossaryText } from '../../glossary/GlossaryText';

/** One ability: in a line with its text, or as a card with its own heading (player mode). */
export function AbilityText({ name, cost, text, card = false }: { name: string; cost?: string; text?: string; card?: boolean }) {
  if (card) {
    return (
      <article className="ability-card">
        <div className="ability-card__head">
          <h4 className="ability-card__name">{name}</h4>
          {cost && <span className="chip">{cost}</span>}
        </div>
        {text && (
          <p className="ability-card__text">
            <GlossaryText text={text} rules />
          </p>
        )}
      </article>
    );
  }
  return (
    <p className="block-view__ability">
      <strong>{name}</strong>
      {cost ? <span className="muted"> ({cost})</span> : null}
      {text ? (
        <>
          . <GlossaryText text={text} rules />
        </>
      ) : null}
    </p>
  );
}

/** Abilities every entry of the type has (profile `common`), unless the entry has its own of the same name. */
export function CommonAbilities({ def, own, cards = false }: { def: BlockDef; own: { name: string }[]; cards?: boolean }) {
  const lt = useLocalize();
  const names = new Set(own.map((item) => item.name.trim().toLowerCase()));
  const shown = (def.common ?? []).filter((ability) => !names.has(lt(ability.name).toLowerCase()));
  return shown.map((ability) => (
    <AbilityText key={ability.key} name={lt(ability.name)} cost={ability.cost && lt(ability.cost)} text={lt(ability.text)} card={cards} />
  ));
}
