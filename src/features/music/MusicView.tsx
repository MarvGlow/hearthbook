import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Id, MixedSound, MusicScene, MusicTrack } from '../../core/model/types';
import { buildMusicScene, buildTrack, DEFAULT_EFFECT_VOLUME, DEFAULT_LAYER_VOLUME } from '../../core/music/music';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { useMediaUrl } from '../media/useMediaUrl';
import { PlayIcon } from './MusicControl';
import { addMusicScene, deleteMusicScene, moveTrack, updateMusicScene, updateSound, type SoundList } from './musicRepo';
import { useMusic } from './musicStore';
import { useAudioIntake } from './useAudioIntake';
import { useMusicFolder } from './useMusicFolder';
import { useSortedMusic } from './useSortedMusic';
import { VolumeSlider } from './VolumeSlider';
import './music.css';

function useOpenScene(): MusicScene | undefined {
  const { campaign } = useCampaign();
  const scenes = useSortedMusic(campaign.music);
  const id = useUi((s) => s.musicSceneId);
  return scenes.find((s) => s.id === id) ?? scenes[0];
}

/** Left column: all music scenes of the campaign (MU1). */
export function MusicSidebar() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const scenes = useSortedMusic(campaign.music);
  const open = useOpenScene();
  const openMusicScene = useUi((s) => s.openMusicScene);
  const playingId = useMusic((s) => (s.playing ? s.selectedId : null));
  const [name, setName] = useState('');

  return (
    <div className="stack">
      <ul className="scene-list" aria-label={t('music.scenes')}>
        {scenes.map((scene) => (
          <li key={scene.id}>
            <button
              type="button"
              className="button scene-list__open"
              aria-current={open?.id === scene.id ? 'true' : undefined}
              onClick={() => openMusicScene(scene.id)}
            >
              {scene.name}
              {playingId === scene.id && <span className="muted small"> · {t('music.playingNow')}</span>}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="row"
        onSubmit={async (event) => {
          event.preventDefault();
          const scene = buildMusicScene(name.trim() || t('music.sceneN', { number: scenes.length + 1 }));
          await addMusicScene(campaign.id, scene);
          setName('');
          openMusicScene(scene.id);
        }}
      >
        <label className="visually-hidden" htmlFor="new-music-scene">
          {t('music.newLabel')}
        </label>
        <input
          id="new-music-scene"
          className="input scene-list__new"
          value={name}
          placeholder={t('music.newPlaceholder')}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="button">
          {t('common.create')}
        </button>
      </form>
    </div>
  );
}

/** Middle and right column: the open music scene and where it is used. */
export function MusicView() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const hasFolder = useMusicFolder(campaign.id);
  const scene = useOpenScene();
  return (
    <>
      <main className="shell__content panel" aria-label={t('layout.content')}>
        <div className="stack">
          {hasFolder === false && <p className="warning">{t('music.needFolder')}</p>}
          {scene ? (
            <OpenScene key={scene.id} scene={scene} canPlay={hasFolder === true} />
          ) : (
            <>
              <h2>{t('music.title')}</h2>
              <p className="empty-hint">{t('music.empty')}</p>
            </>
          )}
        </div>
      </main>
      <aside className="shell__context panel" aria-label={t('layout.context')}>
        {scene && <UsedIn musicSceneId={scene.id} />}
      </aside>
    </>
  );
}

function OpenScene({ scene, canPlay }: { scene: MusicScene; canPlay: boolean }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const playing = useMusic((s) => s.playing && s.selectedId === scene.id);
  const [deleting, setDeleting] = useState(false);
  const silent = scene.tracks.length + scene.layers.length === 0;

  return (
    <>
      <div className="music-head">
        <DraftInput
          className="entry__name entry__name-input"
          value={scene.name}
          aria-label={t('music.name')}
          title={t('music.name')}
          onCommit={(name) => name.trim() && void updateMusicScene(campaign.id, scene.id, (s) => ({ ...s, name: name.trim() }))}
        />
        <button
          type="button"
          className="button music-head__play"
          disabled={!canPlay || (silent && !playing)}
          onClick={() => {
            const music = useMusic.getState();
            if (playing) {
              music.pause();
              return;
            }
            // Listening while preparing means the saved volumes, not those of the last evening.
            music.resetLive(scene);
            void music.play(scene.id);
          }}
        >
          <PlayIcon playing={playing} /> {playing ? t('music.pause') : t('music.play')}
        </button>
      </div>
      <SoundSection scene={scene} list="tracks" sounds={scene.tracks} canPlay={canPlay} />
      <SoundSection scene={scene} list="layers" sounds={scene.layers} canPlay={canPlay} />
      <SoundSection scene={scene} list="effects" sounds={scene.effects} canPlay={canPlay} />
      <footer className="row">
        <button type="button" className="button button--small button--ghost" style={{ marginLeft: 'auto' }} onClick={() => setDeleting(true)}>
          {t('music.delete')}
        </button>
      </footer>
      <ConfirmDialog
        open={deleting}
        title={t('music.deleteTitle')}
        message={t('music.deleteMessage', { name: scene.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          void deleteMusicScene(campaign.id, scene.id);
        }}
      />
    </>
  );
}

interface SectionProps {
  scene: MusicScene;
  list: SoundList;
  sounds: (MusicTrack | MixedSound)[];
  canPlay: boolean;
}

function SoundSection({ scene, list, sounds, canPlay }: SectionProps) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const intake = useAudioIntake(campaign.id, (paths) => {
    const added = paths.map(buildTrack);
    void updateMusicScene(campaign.id, scene.id, (s) => {
      if (list === 'tracks') return { ...s, tracks: [...s.tracks, ...added] };
      const volume = list === 'layers' ? DEFAULT_LAYER_VOLUME : DEFAULT_EFFECT_VOLUME;
      return { ...s, [list]: [...s[list], ...added.map((sound) => ({ ...sound, volume }))] };
    });
  });
  const saveVolume = useCallback(
    (volume: number) => void updateMusicScene(campaign.id, scene.id, (s) => ({ ...s, volume })),
    [campaign.id, scene.id],
  );

  return (
    <section className="music-section" aria-labelledby={`music-${list}`} onDrop={intake.onDrop} onDragOver={intake.onDragOver}>
      <header className="music-section__head">
        <h3 id={`music-${list}`} className="label">
          {t(`music.${list}`)}
        </h3>
        {list === 'tracks' && sounds.length > 0 && (
          <VolumeSlider
            label={t('music.volumeOf', { name: t('music.tracks') })}
            value={scene.volume}
            onLive={(v) => useMusic.getState().setLive(scene.id, v)}
            onCommit={saveVolume}
          />
        )}
        <button type="button" className="button button--small" disabled={!canPlay} aria-label={t(`music.add.${list}`)} onClick={intake.choose}>
          {t('music.addFiles')}
        </button>
      </header>
      {sounds.length === 0 ? (
        <p className="muted small">{t(`music.hint.${list}`)}</p>
      ) : (
        <ul className="music-sounds">
          {sounds.map((sound, index) => (
            <SoundRow key={sound.id} scene={scene} list={list} sound={sound} index={index} canPlay={canPlay} />
          ))}
        </ul>
      )}
      {intake.elements}
    </section>
  );
}

function SoundRow({ scene, list, sound, index, canPlay }: { scene: MusicScene; list: SoundList; sound: MusicTrack | MixedSound; index: number; canPlay: boolean }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const file = useMediaUrl(campaign.id, sound.file.path);
  const current = useMusic((s) => s.playing && s.trackId === sound.id);
  const saveVolume = useCallback(
    (volume: number) => void updateSound(campaign.id, scene.id, list, sound.id, { volume }),
    [campaign.id, scene.id, list, sound.id],
  );
  const { name } = sound;

  return (
    <li className="music-sounds__item" aria-current={current ? 'true' : undefined}>
      <div className="music-sounds__name">
        <DraftInput
          value={name}
          aria-label={t('music.soundName')}
          title={sound.file.path}
          onCommit={(next) => next.trim() && void updateSound(campaign.id, scene.id, list, sound.id, { name: next.trim() })}
        />
        {file.status === 'missing' && <span className="music-sounds__missing small">{t('warnings.missingMedia', { path: sound.file.path })}</span>}
        {file.status === 'noAccess' && <span className="music-sounds__missing small">{t('warnings.noAccessMedia')}</span>}
      </div>
      {'volume' in sound && (
        <VolumeSlider
          label={t('music.volumeOf', { name })}
          value={sound.volume}
          onLive={(v) => useMusic.getState().setLive(sound.id, v)}
          onCommit={saveVolume}
        />
      )}
      <span className="music-sounds__buttons">
        {list === 'effects' && 'volume' in sound && (
          <button
            type="button"
            className="button button--small button--ghost"
            disabled={!canPlay}
            aria-label={t('music.playSound', { name })}
            title={t('music.playSound', { name })}
            onClick={() => void useMusic.getState().playEffect(sound)}
          >
            <PlayIcon playing={false} />
          </button>
        )}
        {list === 'tracks' && scene.tracks.length > 1 && (
          <>
            <MoveButton label={t('sessions.moveUp', { name })} disabled={index === 0} onClick={() => void moveTrack(campaign.id, scene.id, sound.id, -1)}>
              ↑
            </MoveButton>
            <MoveButton
              label={t('sessions.moveDown', { name })}
              disabled={index === scene.tracks.length - 1}
              onClick={() => void moveTrack(campaign.id, scene.id, sound.id, 1)}
            >
              ↓
            </MoveButton>
          </>
        )}
        <MoveButton label={t('music.removeSound', { name })} onClick={() => void updateSound(campaign.id, scene.id, list, sound.id, null)}>
          ✕
        </MoveButton>
      </span>
    </li>
  );
}

function MoveButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className="button button--small button--ghost" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** Which scenes start this music; a click opens the scene in the planner. */
function UsedIn({ musicSceneId }: { musicSceneId: Id }) {
  const { t } = useTranslation();
  const { sessions } = useCampaign();
  const uses = sessions.flatMap((session) => session.scenes.filter((s) => s.musicSceneId === musicSceneId).map((scene) => ({ session, scene })));
  return (
    <section className="stack" aria-labelledby="music-used">
      <h2 id="music-used" className="label">
        {t('music.usedIn')}
      </h2>
      {uses.length === 0 ? (
        <p className="muted small">{t('music.unused')}</p>
      ) : (
        <ul className="plain-list">
          {uses.map(({ session, scene }) => (
            <li key={scene.id}>
              <button
                type="button"
                className="link"
                onClick={() => {
                  const ui = useUi.getState();
                  ui.setSessionId(session.id);
                  ui.setPlanSceneId(scene.id);
                  ui.setPrepareView('session');
                }}
              >
                {scene.title || t('sessions.untitledScene')}
              </button>{' '}
              <span className="muted small">{t('sessions.sessionN', { number: session.number })}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
