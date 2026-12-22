import { describe, expect, it } from 'vitest';
import { oneLinePerScene } from './useBacklinks';

describe('mentions in scenes', () => {
  it('joins plan and pin of the same scene, and keeps notes', () => {
    expect(
      oneLinePerScene([
        { sceneId: 'a', kind: 'plan' },
        { sceneId: 'a', kind: 'pin' },
        { sceneId: 'b', kind: 'pin' },
        { sceneId: 'c', kind: 'plan' },
        { sceneId: 'a', kind: 'note', text: 'Tür offen' },
      ]),
    ).toEqual([
      { sceneId: 'a', kind: 'scene' },
      { sceneId: 'b', kind: 'pin' },
      { sceneId: 'c', kind: 'plan' },
      { sceneId: 'a', kind: 'note', text: 'Tür offen' },
    ]);
  });
});
