import { useState, type InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  /** Called when the field is left or Enter is pressed, only if the value changed. */
  onCommit: (value: string) => void;
}

/** Input that keeps a local draft and saves on leaving the field (no save button, G4). */
export function DraftInput({ value, onCommit, className, ...rest }: Props) {
  // null while not editing: then the field shows the saved value.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      {...rest}
      className={className ?? 'input'}
      value={draft ?? value}
      onFocus={() => setDraft(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== value) onCommit(draft);
        setDraft(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          setDraft(value);
          event.stopPropagation();
        }
      }}
    />
  );
}

interface AreaProps {
  value: string;
  onCommit: (value: string) => void;
  label: string;
  placeholder?: string;
  rows?: number;
}

export function DraftTextarea({ value, onCommit, label, placeholder, rows = 2 }: AreaProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <textarea
      className="textarea"
      aria-label={label}
      placeholder={placeholder}
      rows={rows}
      value={draft ?? value}
      onFocus={() => setDraft(value)}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== value) onCommit(draft);
        setDraft(null);
      }}
    />
  );
}

