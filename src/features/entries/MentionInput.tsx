import { useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { insertMention, mentionAt, suggest, type LinkTarget, type MentionQuery } from '../../core/links/richText';
import { typeLabel } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { createLinkedNote } from './entryRepo';

export interface MentionInputHandle {
  focus: () => void;
  /** Inserts "@Name " at the caret (quick insert of pinned entries, T2). */
  insertLink: (target: LinkTarget) => void;
}

interface Props {
  /** Text as edited, links written as "@Name". */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Called for every link chosen from the suggestions or inserted. */
  onLink: (target: LinkTarget) => void;
  label: string;
  placeholder: string;
  multiline?: boolean;
  /** A field without line breaks that still starts with two lines and grows with its text. */
  grow?: boolean;
  /** Entry being edited; it is not offered as a link to itself. */
  selfId?: string;
  /** Enter in a one-line field (when no suggestion is taken). */
  onEnter?: () => void;
  /** Escape when no suggestion list is open. */
  onEscape?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  /** Caret position to put the caret at on mount. */
  initialCaret?: number;
  className?: string;
  handle?: Ref<MentionInputHandle>;
}

/** Text field with @ suggestions (V1) and "Neu anlegen" (V2). Used for direct editing and live notes. */
export function MentionInput({
  draft,
  onDraftChange,
  onLink,
  label,
  placeholder,
  multiline = true,
  grow = false,
  selfId,
  onEnter,
  onEscape,
  onBlur,
  autoFocus,
  initialCaret,
  className,
  handle,
}: Props) {
  const { t, i18n } = useTranslation();
  const { entries, byId, campaign, profile } = useCampaign();
  const recent = useUi((s) => s.recent);
  const listId = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [mention, setMention] = useState<MentionQuery | null>(null);
  const [active, setActive] = useState(0);
  const [navigated, setNavigated] = useState(false);
  /** Caret position to apply right after the next render (before the user can type on). */
  const pendingCaret = useRef<number | null>(initialCaret ?? null);
  const draftRef = useRef(draft);
  /** Caret position right after the space that follows an inserted link. */
  const autoSpaceAt = useRef<number | null>(null);
  useLayoutEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const targets = useMemo(
    () => entries.filter((e) => !e.archived && e.id !== selfId).map((e) => ({ id: e.id, name: e.name })),
    [entries, selfId],
  );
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
    if (!el) return;
    if (multiline || grow) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight + 2}px`;
    }
    if (pendingCaret.current !== null) {
      if (document.activeElement !== el) el.focus();
      el.setSelectionRange(pendingCaret.current, pendingCaret.current);
      pendingCaret.current = null;
    }
  }, [draft, multiline, grow]);

  useImperativeHandle(handle, () => ({
    focus: () => area.current?.focus(),
    insertLink: (target) => {
      const el = area.current;
      const text = draftRef.current;
      const caret = el && document.activeElement === el ? el.selectionStart : text.length;
      const before = text.slice(0, caret);
      const gap = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
      const inserted = `${gap}@${target.name} `;
      const after = text.slice(caret).replace(/^ /, '');
      pendingCaret.current = caret + inserted.length;
      autoSpaceAt.current = caret + inserted.length;
      onLink(target);
      onDraftChange(before + inserted + after);
      setMention(null);
    },
  }));

  function updateMention(text: string, caret: number) {
    setMention(mentionAt(text, caret));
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
    onLink(target);
    onDraftChange(text);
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
      onDraftChange(draft.slice(0, caret - 1) + event.key + draft.slice(caret));
      return;
    }
    autoSpaceAt.current = null;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (mention) setMention(null);
      else onEscape?.();
      return;
    }
    if (event.key === 'Enter' && !multiline && !event.nativeEvent.isComposing) {
      event.preventDefault();
      setMention(null);
      onEnter?.();
    }
  }

  return (
    <div className={`mention-input ${className ?? ''}`}>
      <textarea
        ref={area}
        className="editable__input"
        value={draft}
        rows={multiline ? 3 : grow ? 2 : 1}
        aria-label={label}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        autoFocus={autoFocus}
        onChange={(event) => {
          onDraftChange(event.target.value);
          updateMention(event.target.value, event.target.selectionStart);
        }}
        onSelect={(event) => updateMention(event.currentTarget.value, event.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setMention(null);
          onBlur?.();
        }}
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
