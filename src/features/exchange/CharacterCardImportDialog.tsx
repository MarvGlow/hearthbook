import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../core/db/database';
import type { Id } from '../../core/model/types';
import { useClassLevelLabel } from '../entries/useClassLevelLabel';
import { getProfile } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { fromRecord } from '../entries/entryRepo';
import { loadMedia } from '../media/mediaRepo';
import {
  applyCharacterCard,
  cardChanges,
  createFromCharacterCard,
  PLAYER_CHARACTER,
  suggestCharacter,
  type CharacterCardFile,
} from '../transfer/characterCard';
import './exchange.css';

interface Props {
  card: CharacterCardFile | null;
  /** Inside a campaign: the card goes into this campaign. From the start screen the GM picks one. */
  campaignId?: Id;
  onClose: () => void;
  onDone?: (campaignId: Id) => void;
}

const NEW = 'new';

/** X6, game master side: updates a player character from a character card. GM note and history stay. */
export function CharacterCardImportDialog({ card, campaignId, onClose, onDone }: Props) {
  const { t } = useTranslation();
  return (
    <Dialog open={card !== null} onClose={onClose} title={t('characterCard.importTitle')} wide>
      {card && <CardImportForm card={card} fixedCampaignId={campaignId} onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function CardImportForm({
  card,
  fixedCampaignId,
  onClose,
  onDone,
}: {
  card: CharacterCardFile;
  fixedCampaignId?: Id;
  onClose: () => void;
  onDone?: (campaignId: Id) => void;
}) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const campaignSelectId = useId();
  const profile = getProfile(card.profile.id);
  const classLevel = useClassLevelLabel(profile);
  const campaigns = useLiveQuery(
    async () =>
      (await db.campaigns.filter((c) => c.role === 'gm' && c.archived === 0 && c.profileId === card.profile.id).toArray()).sort(
        (a, b) => (b.lastOpenedAt ?? b.updatedAt).localeCompare(a.lastOpenedAt ?? a.updatedAt),
      ),
    [card.profile.id],
  );
  const [pickedCampaign, setPickedCampaign] = useState<Id | null>(null);
  const campaignId = fixedCampaignId ?? pickedCampaign ?? campaigns?.[0]?.id;
  const characters = useLiveQuery(
    async () =>
      campaignId
        ? (await db.entries.where('campaignId').equals(campaignId).toArray())
            .filter((r) => r.type === PLAYER_CHARACTER && r.archived === 0)
            .map(fromRecord)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [campaignId],
  );
  const [pickedTarget, setPickedTarget] = useState<{ campaignId: Id | undefined; id: string } | null>(null);
  const suggestion = characters ? suggestCharacter(card, characters) : undefined;
  const target = pickedTarget && pickedTarget.campaignId === campaignId ? pickedTarget.id : (suggestion?.id ?? NEW);
  const entry = characters?.find((c) => c.id === target);
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [imageStatus, setImageStatus] = useState<{ key: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const imagePath = card.character.image?.path;
  const imageKey = `${campaignId}:${imagePath}`;
  const imageOk = imageStatus?.key === imageKey ? imageStatus.ok : false;

  useEffect(() => {
    if (!campaignId || !imagePath) return;
    let cancelled = false;
    void loadMedia(campaignId, imagePath).then((result) => {
      if (!cancelled) setImageStatus({ key: `${campaignId}:${imagePath}`, ok: result.status === 'ok' });
    });
    return () => {
      cancelled = true;
    };
  }, [campaignId, imagePath]);

  if (!campaigns) return null;
  if (campaigns.length === 0 && !fixedCampaignId) {
    return (
      <div className="stack">
        <p>{t('characterCard.noCampaign', { system: profile?.name ?? card.profile.id })}</p>
        <div className="dialog__actions">
          <button type="button" className="button" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    );
  }

  const labels = { classLevel: classLevel.label, image: t('characterCard.image') };
  const changes = entry ? cardChanges(card, entry, profile, labels) : [];
  const isChecked = (key: string) => !unchecked.has(key) && (key !== 'image' || imageOk);

  async function submit() {
    if (!campaignId || busy) return;
    setBusy(true);
    try {
      if (entry) {
        const keys = changes.map((c) => c.key).filter(isChecked);
        await applyCharacterCard(entry.id, card, keys);
        toast(
          keys.length
            ? t('characterCard.updated', { name: entry.name })
            : t('characterCard.nothingChanged', { name: entry.name }),
        );
      } else {
        const created = await createFromCharacterCard(campaignId, card, imageOk);
        toast(t('characterCard.created', { name: created.name }));
      }
      onDone?.(campaignId);
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  const who = [card.character.name, card.character.playerName, card.character.classLevel].filter(Boolean).join(' · ');

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p>
        <strong>{who}</strong>
      </p>
      {!fixedCampaignId && (
        <label className="field" htmlFor={campaignSelectId}>
          <span className="label">{t('characterCard.campaign')}</span>
          <select
            id={campaignSelectId}
            className="select"
            value={campaignId}
            onChange={(event) => setPickedCampaign(event.target.value)}
          >
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="choice-group choice-group--column">
        <legend className="label">{t('characterCard.target')}</legend>
        {(characters ?? []).map((c) => (
          <label key={c.id} className="choice">
            <input
              type="radio"
              name="card-target"
              checked={target === c.id}
              onChange={() => setPickedTarget({ campaignId, id: c.id })}
            />
            <span>
              {c.name}
              {c.pc?.playerName ? ` · ${c.pc.playerName}` : ''}
              {suggestion?.id === c.id ? ` (${t('characterCard.suggested')})` : ''}
            </span>
          </label>
        ))}
        <label className="choice">
          <input
            type="radio"
            name="card-target"
            checked={target === NEW}
            onChange={() => setPickedTarget({ campaignId, id: NEW })}
          />
          <span>{t('characterCard.asNew', { name: card.character.name })}</span>
        </label>
      </fieldset>

      {entry && (
        <fieldset className="choice-group choice-group--column">
          <legend className="label">{t('characterCard.changes')}</legend>
          {changes.length === 0 && <p className="muted">{t('characterCard.noChanges')}</p>}
          {changes.map((change) => {
            const disabled = change.key === 'image' && !imageOk;
            return (
              <label key={change.key} className="choice">
                <input
                  type="checkbox"
                  checked={isChecked(change.key)}
                  disabled={disabled}
                  onChange={(event) =>
                    setUnchecked((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.delete(change.key);
                      else next.add(change.key);
                      return next;
                    })
                  }
                />
                <span>
                  {lt(change.label)}
                  {disabled && <span className="muted small"> · {t('characterCard.imageMissing', { path: imagePath })}</span>}
                </span>
              </label>
            );
          })}
          <p className="muted small">{t('characterCard.keeps')}</p>
        </fieldset>
      )}
      {!entry && <p className="muted small">{t('characterCard.newHint')}</p>}

      <div className="dialog__actions">
        <button type="button" className="button" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button button--primary" disabled={busy || !campaignId}>
          {entry ? t('characterCard.apply') : t('characterCard.create')}
        </button>
      </div>
    </form>
  );
}
