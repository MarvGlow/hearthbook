import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MixedSound, MusicScene } from '../../core/model/types';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { currentSceneOf, useCurrentSession } from '../sessions/useSession';
import { useMusic } from './musicStore';
import { useMusicFolder } from './useMusicFolder';
import { useSortedMusic } from './useSortedMusic';
import { VolumeSlider } from './VolumeSlider';
import './music.css';

/** Hands the music of the current scene to the player (P5, MU2). */
function useFollowScene(on: boolean): void {
  const session = useCurrentSession();
  const scene = session && currentSceneOf(session);
  const key = scene ? `${scene.id}:${scene.musicSceneId ?? ''}` : null;
  const musicSceneId = scene?.musicSceneId;
  useEffect(() => {
    if (on && key) useMusic.getState().follow(key, musicSceneId);
  }, [on, key, musicSceneId]);
}

/** MU3: play/pause and the name in the bar at the table; everything else in a panel above it. */
export function MusicControl() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const hasFolder = useMusicFolder(campaign.id);
  const scenes = useSortedMusic(campaign.music);
  const selectedId = useMusic((s) => s.selectedId);
  const selected = scenes.find((s) => s.id === selectedId);
  const playing = useMusic((s) => s.playing);
  const problems = useMusic((s) => s.problems);
  const atTable = useUi((s) => s.phase === 'table');
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useFollowScene(atTable);

  if (!hasFolder || scenes.length === 0) return null;
  const { play, pause } = useMusic.getState();

  return (
    <div
      className="music-control"
      role="group"
      aria-label={t('music.title')}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <button
        type="button"
        className="button music-control__play"
        disabled={!selected}
        aria-label={playing ? t('music.pause') : t('music.play')}
        title={playing ? t('music.pause') : t('music.play')}
        onClick={() => (playing ? pause() : void play())}
      >
        <PlayIcon playing={playing} />
      </button>
      <button
        ref={toggle}
        type="button"
        className="button music-control__name"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title={selected?.name}
        onClick={() => setOpen(!open)}
      >
        <span className="music-control__text">{selected?.name ?? t('music.choose')}</span>
        {problems.length > 0 && (
          <span className="music-control__alert" role="img" aria-label={t('music.hasProblems')}>
            !
          </span>
        )}
      </button>
      {open && (
        <div id={panelId} className="music-control__panel panel stack">
          <MusicPanel scenes={scenes} selected={selected} />
        </div>
      )}
    </div>
  );
}

export function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
      {playing ? <path d="M3 2h4v12H3zM9 2h4v12H9z" /> : <path d="M4 2l10 6-10 6z" />}
    </svg>
  );
}

function MusicPanel({ scenes, selected }: { scenes: MusicScene[]; selected: MusicScene | undefined }) {
  const { t } = useTranslation();
  const { playing, trackId, master, live, problems } = useMusic();
  const { play, skip, setLive, setMaster, saveMaster, playEffect } = useMusic.getState();
  const track = selected?.tracks.find((x) => x.id === trackId);

  return (
    <>
      <div className="row" role="group" aria-label={t('music.scenes')}>
        {scenes.map((scene) => (
          <button key={scene.id} type="button" className="button button--small" aria-pressed={scene.id === selected?.id} onClick={() => void play(scene.id)}>
            {scene.name}
          </button>
        ))}
      </div>
      {selected && playing && track && (
        <div className="music-control__track">
          <span className="small">
            <span className="muted">{t('music.nowPlaying')}</span> {track.name}
          </span>
          {selected.tracks.length > 1 && (
            <button type="button" className="button button--small" onClick={skip}>
              {t('music.next')}
            </button>
          )}
        </div>
      )}
      <ul className="music-mix">
        <li>
          <span>{t('music.master')}</span>
          <VolumeSlider label={t('music.master')} value={master} onLive={setMaster} onCommit={saveMaster} />
        </li>
        {selected && selected.tracks.length > 0 && (
          <li>
            <span>{t('music.tracks')}</span>
            <VolumeSlider label={t('music.tracks')} value={live[selected.id] ?? selected.volume} onLive={(v) => setLive(selected.id, v)} />
          </li>
        )}
        {selected?.layers.map((layer) => (
          <LayerRow key={layer.id} layer={layer} volume={live[layer.id] ?? layer.volume} />
        ))}
      </ul>
      {selected && selected.effects.length > 0 && (
        <section className="stack" aria-label={t('music.effects')}>
          <h3 className="label">{t('music.effects')}</h3>
          <ul className="music-mix">
            {selected.effects.map((effect) => (
              <li key={effect.id}>
                <button
                  type="button"
                  className="button button--small music-mix__button"
                  title={t('music.playSound', { name: effect.name })}
                  onClick={() => void playEffect(effect)}
                >
                  {effect.name}
                </button>
                <VolumeSlider
                  label={t('music.volumeOf', { name: effect.name })}
                  value={live[effect.id] ?? effect.volume}
                  onLive={(v) => setLive(effect.id, v)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {problems.length > 0 && (
        <p className="music-control__problems small" role="alert">
          {t('music.problems', { paths: problems.join(', ') })}
        </p>
      )}
    </>
  );
}

/** An ambience layer at the table: slider and a button that silences it and brings it back. */
function LayerRow({ layer, volume }: { layer: MixedSound; volume: number }) {
  const { t } = useTranslation();
  const setLive = useMusic((s) => s.setLive);
  const [before, setBefore] = useState(layer.volume);
  const silent = volume === 0;
  return (
    <li>
      <button
        type="button"
        className="button button--small music-mix__button"
        aria-pressed={!silent}
        title={silent ? t('music.unmute', { name: layer.name }) : t('music.mute', { name: layer.name })}
        onClick={() => {
          if (!silent) setBefore(volume);
          setLive(layer.id, silent ? before || layer.volume || 0.5 : 0);
        }}
      >
        {layer.name}
      </button>
      <VolumeSlider label={t('music.volumeOf', { name: layer.name })} value={volume} onLive={(v) => setLive(layer.id, v)} />
    </li>
  );
}

/** Outside the table the control only appears while music is playing, so it can always be stopped. */
export function MusicDock() {
  const playing = useMusic((s) => s.playing);
  if (!playing) return null;
  return (
    <div className="music-dock panel">
      <MusicControl />
    </div>
  );
}
