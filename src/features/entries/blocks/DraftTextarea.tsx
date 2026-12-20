import { useEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';

interface Props extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onCommit: (value: string) => void;
  /** Also save while typing, after a short pause (nothing is lost if the app closes). */
  saveWhileTyping?: boolean;
}

const PAUSE_MS = 800;

/** Multi-line field that keeps a local draft and saves on leaving it (no save button, G4). */
export function DraftTextarea({ value, onCommit, className, saveWhileTyping = true, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committed = useRef(value);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function commit(next: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (next !== committed.current) {
      committed.current = next;
      onCommit(next);
    }
  }

  return (
    <textarea
      {...rest}
      className={className ?? 'textarea'}
      value={draft ?? value}
      onFocus={() => {
        committed.current = value;
        setDraft(value);
      }}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (saveWhileTyping) {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(next), PAUSE_MS);
        }
      }}
      onBlur={() => {
        if (draft !== null) commit(draft);
        setDraft(null);
      }}
    />
  );
}
