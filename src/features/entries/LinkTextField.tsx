import { useMemo, useState } from 'react';
import { fromEditable, toEditable, type LinkTarget } from '../../core/links/richText';
import { useCampaign } from '../campaign/CampaignContext';
import { LinkText } from './LinkText';
import { MentionInput } from './MentionInput';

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
 * Direct editing (E3) with @ links (V1, V2): a visible field; a click turns it into a
 * text field where links read "@Name". Leaving the field saves and shows links again.
 */
export function LinkTextField({ value, onSave, label, placeholder, multiline = true, selfId, className }: Props) {
  const { entries, byId } = useCampaign();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [known, setKnown] = useState<LinkTarget[]>([]);
  const allTargets = useMemo(() => entries.map((e) => ({ id: e.id, name: e.name })), [entries]);

  function startEditing() {
    const editable = toEditable(value, (id) => byId.get(id)?.name);
    setDraft(editable.text);
    setKnown(editable.known);
    setEditing(true);
  }

  function finish() {
    setEditing(false);
    const next = fromEditable(draft, known, allTargets).text;
    if (next !== value) onSave(next);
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
      <MentionInput
        draft={draft}
        onDraftChange={setDraft}
        onLink={(target) => setKnown((k) => [...k.filter((x) => x.id !== target.id), target])}
        label={label}
        placeholder={placeholder}
        multiline={multiline}
        grow
        selfId={selfId}
        initialCaret={draft.length}
        onEnter={finish}
        onEscape={finish}
        onBlur={finish}
      />
    </div>
  );
}
