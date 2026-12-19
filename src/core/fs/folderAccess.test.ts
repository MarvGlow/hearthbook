import { describe, expect, it } from 'vitest';
import { downloadName, safeName } from './folderAccess';

describe('file names', () => {
  it('removes characters Windows does not allow', () => {
    expect(safeName('Kult: Spirale?/Teil 2.')).toBe('Kult SpiraleTeil 2');
    expect(safeName('   ')).toBe('Kampagne');
  });

  it('spells out umlauts for downloads', () => {
    expect(downloadName('Die Nebelküste – Teil Ä')).toBe('Die Nebelkueste Teil Ae');
  });
});
