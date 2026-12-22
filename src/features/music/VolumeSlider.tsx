import { useEffect, useRef, useState } from 'react';

interface Props {
  label: string;
  /** 0–1 */
  value: number;
  /** While dragging, so the change is heard at once. */
  onLive: (value: number) => void;
  /** Once, when the slider is let go. */
  onCommit?: (value: number) => unknown;
}

export function VolumeSlider({ label, value, onLive, onCommit }: Props) {
  const input = useRef<HTMLInputElement>(null);
  // The dragged position, until a new value arrives from outside.
  const [draft, setDraft] = useState<{ from: number; value: number } | null>(null);
  const shown = draft && draft.from === value ? draft.value : value;
  const percent = Math.round(shown * 100);

  // React's onChange fires while dragging; the native "change" event only at the end.
  useEffect(() => {
    const element = input.current;
    if (!element || !onCommit) return;
    const commit = () => void onCommit(Number(element.value) / 100);
    element.addEventListener('change', commit);
    return () => element.removeEventListener('change', commit);
  }, [onCommit]);

  return (
    <span className="volume">
      <input
        ref={input}
        type="range"
        min={0}
        max={100}
        step={1}
        aria-label={label}
        aria-valuetext={`${percent} %`}
        value={percent}
        onChange={(event) => {
          const next = Number(event.target.value) / 100;
          setDraft({ from: value, value: next });
          onLive(next);
        }}
      />
      <span className="muted small volume__percent" aria-hidden="true">
        {percent} %
      </span>
    </span>
  );
}
