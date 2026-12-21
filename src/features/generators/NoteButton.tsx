import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import { addLiveNote } from '../sessions/sessionRepo';
import { currentSceneOf, useCurrentSession } from '../sessions/useSession';

interface Props {
  /** What was rolled, e.g. "Loot" or the name of the table; starts the note. */
  title: string;
  text: string;
  /** Already noted: the same result is not written twice. */
  done: boolean;
  onDone: () => void;
}

/** ZG2: at the table, writes a result as a live note into the current scene. */
export function NoteButton({ title, text, done, onDone }: Props) {
  const { t } = useTranslation();
  const session = useCurrentSession();
  const atTable = useUi((s) => s.phase === 'table');
  const scene = session && currentSceneOf(session);
  if (!atTable || !scene) return null;
  return (
    <button
      type="button"
      className="button button--small"
      disabled={done}
      onClick={() => {
        onDone();
        void addLiveNote(session.id, scene.id, `${title}: ${text}`);
      }}
    >
      {t(done ? 'generators.noteDone' : 'generators.toNote')}
    </button>
  );
}
