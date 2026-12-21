import { useTranslation } from 'react-i18next';
import { useCurrentSession } from '../sessions/useSession';
import { addReward } from './generatorRepo';

interface Props {
  text: string;
  /** Already added: the same result is not written twice. */
  done: boolean;
  onDone: () => void;
}

/** ZG2: writes a result into "Belohnung" in the recap of the current session. */
export function RewardButton({ text, done, onDone }: Props) {
  const { t } = useTranslation();
  const session = useCurrentSession();
  if (!session) return <span className="muted small">{t('generators.noSession')}</span>;
  return (
    <button
      type="button"
      className="button button--small"
      disabled={done}
      onClick={() => {
        onDone();
        void addReward(session.id, text);
      }}
    >
      {done ? t('generators.rewardDone', { number: session.number }) : t('generators.toReward', { number: session.number })}
    </button>
  );
}
