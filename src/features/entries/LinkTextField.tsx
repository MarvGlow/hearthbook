import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  fromEditable,
  insertMention,
  mentionAt,
  suggest,
  toEditable,
  type LinkTarget,
  type MentionQuery,
} from '../../core/links/richText';
import { typeLabel } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { createLinkedNote } from './entryRepo';
import { LinkText } from './LinkText';

interface Props {
  /** Stored text with link markers. */
  value: string;
  onSave: (text: string) => void;
  label: string;
  placeholder: string;
  multiline?: boolean;
  /** Entry being edited; it is not offered as a link to itself. */
  selfId?: string;
  className?: string;
}

/**
 * Direct editing (E3) with @ links (V1, V2): looks like text; a click turns it into a
 * text field where links read "@Name". Leaving the field saves and shows links again.
 */
export function LinkTextField({ value, onSave, label, placeholder, multiline = true, selfId, className }: Props) {
  const { t, i18n } = useTranslation();
  const { entries, byId, campaign, profile } = useCampaign();
  const recent = useUi((s) => s.recent);
  const listId = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [known, setKnown] = useState<LinkTarget[]>([]);
  const [mention, setMention] = useState<MentionQuery | null>(null);
  const [active, setActive] = useState(0);
  const [navigated, setNavigated] = useState(false);
  /** Caret position to apply right after the next render (before the user can type on). */
  const pendingCaret = useRef<number | null>(null);
  const draftRef = useRef('');
  /** Caret position right after the space that follows an inserted link. */
  const autoSpaceAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const targets = useMemo(
    () => entries.filter((e) => !e.archived && e.id !== selfId).map((e) => ({ id: e.id, name: e.name })),
    [entries, selfId],
  );
  const allTargets = useMemo(() => entries.map((e) => ({ id: e.id, name: e.name })), [entries]);
  const suggestions = mention ? suggest(mention.query, targets, recent) : [];
  const query = mention?.query.trim() ?? '';
  const canCreate = query.length > 0 && !targets.some((s) => s.name.toLowerCase() === query.toLowerCase());
  const optionCount = suggestions.length + (canCreate ? 1 : 0);
  // With no matching entry, a word followed by a space hides the list, so typing simply goes on.
  const showList = mention !== null && optionCount > 0 && (suggestions.length > 0 || !mention.query.endsWith(' '));
  // "Neu anlegen" is only taken with Enter after choosing it with the arrow keys (or a click).
  const enterPicks = suggestions.length > 0 || navigated;

  useLayoutEffect(() => {
    const el = area.current;
    if (!el || !editing) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
    if (pendingCaret.current !== null) {
      if (document.activeElement !== el) el.focus();
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [draft, editing]);

  function startEditing() {
    const editable = toEditable(value, (id) => byId.get(id)?.name);
    setDraft(editable.text);
    setKnown(editable.known);
    setEditing(true);
    setMention(null);
    pendingCaret.current = editable.text.length;
  }

  function finish() {
    setEditing(false);
    setMention(null);
    const next = fromEditable(draft, known, allTargets).text;
    if (next !== value) onSave(next);
  }

  function updateMention(text: string, caret: number) {
    const next = mentionAt(text, caret);
    setMention(next);
    setActive(0);
    setNavigated(false);
  }

  function choose(target: LinkTarget, at?: { text: string; mention: MentionQuery; caret: number }) {
    const el = area.current;
    const context = at ?? (el && mention ? { text: draft, mention, caret: el.selectionStart } : null);
    if (!context) return;
    const result = insertMention(context.text, context.mention, context.caret, target.name);
    // Keep whatever was typed while a new entry was being created.
    const latest = draftRef.current;
    const head = context.text.slice(0, context.caret);
    const tail = context.text.slice(context.caret);
    const typed =
      at && latest.length >= context.text.length && latest.startsWith(head) && latest.endsWith(tail)
        ? latest.slice(head.length, latest.length - tail.length)
        : '';
    const text = result.text.slice(0, result.caret) + typed + result.text.slice(result.caret);
    pendingCaret.current = result.caret + typed.length;
    autoSpaceAt.current = typed ? null : result.caret;
    setDraft(text);
    setKnown((k) => [...k.filter((x) => x.id !== target.id), target]);
    setMention(null);
  }

  async function createAndChoose() {
    const el = area.current;
    if (!query || !el || !mention) return;
    // Remember where the "@…" was: creating the entry takes a moment.
    const at = { text: draft, mention, caret: el.selectionStart };
    const entry = await createLinkedNote(campaign.id, profile, query);
    choose({ id: entry.id, name: entry.name }, at);
  }

  function pick(index: number) {
    const target = suggestions[index];
    if (target) choose(target);
    else if (canCreate) void createAndChoose();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (showList) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setNavigated(true);
        setActive((a) => (a + 1) % optionCount);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setNavigated(true);
        setActive((a) => (a - 1 + optionCount) % optionCount);
        return;
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && enterPicks) {
        event.preventDefault();
        pick(active);
        return;
      }
    }
    const el = event.currentTarget;
    if (/^[.,;:!?)]$/.test(event.key) && autoSpaceAt.current === el.selectionStart && el.selectionStart === el.selectionEnd) {
      // "@Name ." → "@Name." : punctuation right after a link takes the place of the added space.
      event.preventDefault();
      const caret = el.selectionStart;
      pendingCaret.current = caret;
      autoSpaceAt.current = null;
      setDraft(draft.slice(0, caret - 1) + event.key + draft.slice(caret));
      return;
    }
    autoSpaceAt.current = null;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (mention) setMention(null);
      else area.current?.blur();
      return;
    }
    if (event.key === 'Enter' && !multiline) {
      event.preventDefault();
      area.current?.blur();
    }
  }

  if (!editing) {
    return (
      <div className={`editable ${className ?? ''}`}>
        <button type="button" className="visually-hidden editable__start" onClick={startEditing}>
          {label}
        </button>
        <div className="editable__view" onClick={startEditing}>
          {value.trim() ? <LinkText text={value} /> : <span className="editable__placeholder">{placeholder}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className={`editable editable--editing ${className ?? ''}`}>
      <textarea
        ref={area}
        className="editable__input"
        value={draft}
        rows={multiline ? 3 : 1}
        aria-label={label}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          setDraft(event.target.value);
          updateMention(event.target.value, event.target.selectionStart);
        }}
        onSelect={(event) => updateMention(event.currentTarget.value, event.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        onBlur={finish}
      />
      {showList && (
        <ul id={listId} role="listbox" className="suggestions panel" aria-label={t('links.suggestions')}>
          {suggestions.map((s, index) => (
            <li
              key={s.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className="suggestions__item"
              onMouseDown={(event) => {
                event.preventDefault();
                choose(s);
              }}
            >
              @{s.name}
              <span className="muted small"> · {typeLabel(profile, byId.get(s.id)?.type, i18n.language)}</span>
            </li>
          ))}
          {canCreate && (
            <li
              id={`${listId}-${suggestions.length}`}
              role="option"
              aria-selected={enterPicks && active === suggestions.length}
              className="suggestions__item suggestions__item--new"
              onMouseDown={(event) => {
                event.preventDefault();
                void createAndChoose();
              }}
            >
              {t('links.createNew', { name: query })}
              {!navigated && suggestions.length === 0 && <span className="muted small"> · {t('links.createHint')}</span>}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
