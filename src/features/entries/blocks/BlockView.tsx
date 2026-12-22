import { useTranslation } from 'react-i18next';
import { ProfileIcon } from '../../../core/icons/Icon';
import { formatModifier, isBlockEmpty, isBroken } from '../../../core/model/blocks';
import type { BlockValue } from '../../../core/model/types';
import type { BlockDef, ConditionDef } from '../../../core/profiles/types';
import { useLocalize } from '../../../core/profiles/useLocalize';
import { GlossaryText } from '../../glossary/GlossaryText';
import { Clock } from './Clock';
import { CommonAbilities } from './CommonAbilities';
import { itemTitle } from './itemTitle';
import './blocks.css';

interface Props {
  def: BlockDef;
  value: BlockValue;
  conditions: ConditionDef[];
  /** Show only the first n items of a list (e.g. "actions:2"). */
  limit?: number;
  /** The heading above already names the block. */
  hideLabel?: boolean;
}

/** Read-only display of a block for detail levels "card" and "compact". Empty blocks show nothing. */
export function BlockView({ def, value, conditions, limit, hideLabel = false }: Props) {
  const { t } = useTranslation();
  const lt = useLocalize();
  if (isBlockEmpty(value) && !def.common?.length) return null;
  const label = lt(def.label);
  const itemDefs = new Map((def.items ?? []).map((i) => [i.key, i]));

  switch (value.kind) {
    case 'values':
      return (
        <div className="row" aria-label={label}>
          {value.items
            .filter((i) => String(i.value).trim() !== '')
            .map((item) => {
              const itemDef = itemDefs.get(item.key);
              const name = itemDef ? lt(itemDef.short ?? itemDef.label) : (item.label ?? item.key);
              const shown = itemDef?.format === 'modifier' ? formatModifier(item.value) : String(item.value);
              return (
                <span key={item.key} className="chip" title={itemTitle(itemDef, lt)}>
                  {name} {shown}
                </span>
              );
            })}
        </div>
      );
    case 'resources': {
      const shown = value.items.filter((i) => i.max !== 0 || i.current !== 0);
      // A broken part shows its "if broken" text instead of its description.
      const texts = shown.flatMap((i) => {
        const brokenNow = !!def.brokenText && isBroken(i);
        const text = brokenNow ? i.brokenText : def.itemText ? i.text : undefined;
        return text?.trim() ? [{ item: i, brokenNow, text }] : [];
      });
      return (
        <>
          <div className="row" aria-label={label}>
            {shown.map((item) => {
              const itemDef = itemDefs.get(item.key);
              const name = itemDef ? lt(itemDef.short ?? itemDef.label) : (item.label ?? item.key);
              return (
                <span
                  key={item.key}
                  className={`chip${isBroken(item) && def.brokenText ? ' chip--condition' : ''}`}
                  title={itemTitle(itemDef, lt)}
                >
                  {name} {item.current === item.max ? item.max : `${item.current}/${item.max}`}
                  {isBroken(item) && def.brokenText ? ` · ${t('blocks.broken')}` : ''}
                </span>
              );
            })}
          </div>
          {texts.map(({ item, brokenNow, text }) => (
            <p key={item.key} className={`small ${brokenNow ? 'block__broken' : 'block__item-text'}`}>
              <strong>
                {itemDefs.get(item.key) ? lt(itemDefs.get(item.key)?.label) : (item.label ?? item.key)}
                {brokenNow ? ` · ${t('blocks.broken')}` : ''}:
              </strong>{' '}
              <GlossaryText text={text} />
            </p>
          ))}
        </>
      );
    }
    case 'conditions': {
      const defs = new Map(conditions.map((c) => [c.key, c]));
      return (
        <div className="row" aria-label={label}>
          {value.items.map((item) => {
            const condition = defs.get(item.key);
            return (
              <span key={item.key} className="chip chip--condition" title={condition ? lt(condition.short) : undefined}>
                <ProfileIcon name={condition?.icon} />
                {condition ? lt(condition.label) : item.key}
                {condition?.maxLevel ? ` ${item.level}` : ''}
              </span>
            );
          })}
        </div>
      );
    }
    case 'abilities': {
      const shown = limit ? value.items.slice(0, limit) : value.items;
      const rest = value.items.length - shown.length;
      return (
        <div className="block-view">
          {!hideLabel && <p className="label">{label}</p>}
          <CommonAbilities def={def} own={value.items} />
          {shown.map((item, index) => (
            <p key={index} className="block-view__ability">
              <strong>{item.name}</strong>
              {item.cost ? <span className="muted"> ({item.cost})</span> : null}
              {item.text ? (
                <>
                  . <GlossaryText text={item.text} />
                </>
              ) : null}
            </p>
          ))}
          {rest > 0 && <p className="muted small">{t('blocks.moreItems', { count: rest })}</p>}
        </div>
      );
    }
    case 'counters':
      return (
        <div className="row" aria-label={label}>
          {value.items.map((item) => (
            <span key={item.key} className="chip">
              {item.segments ? <Clock value={item.value} segments={item.segments} size={20} /> : null} {item.label} {item.value}
              {item.max ? `/${item.max}` : ''}
            </span>
          ))}
        </div>
      );
    case 'text':
      return (
        <div className="block-view">
          {!hideLabel && <p className="label">{label}</p>}
          <p className="block-view__text">
            <GlossaryText text={value.value} />
          </p>
        </div>
      );
  }
}
