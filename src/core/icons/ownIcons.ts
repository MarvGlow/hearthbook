import { createLucideIcon } from 'lucide-react';

/** Drawn for Hearthbook where Lucide has nothing fitting; same grid (24 × 24) and same line style. */

/** A figure lying on the ground. */
export const Prone = createLucideIcon('prone', [
  ['circle', { cx: '5', cy: '13', r: '2.5', key: 'head' }],
  ['path', { d: 'M10 15.5h5l2.5-6 3.5 6', key: 'body' }],
  ['path', { d: 'M2 20h20', key: 'ground' }],
]);

/** A frightened face: raised brows and a trembling mouth. */
export const Scared = createLucideIcon('scared', [
  ['circle', { cx: '12', cy: '12', r: '10', key: 'face' }],
  ['path', { d: 'M6.5 8.5 9 7M17.5 8.5 15 7', key: 'brows' }],
  ['path', { d: 'M9 11v.01M15 11v.01', key: 'eyes' }],
  ['path', { d: 'm7.5 17 1.5-1.5 1.5 1.5 1.5-1.5 1.5 1.5 1.5-1.5 1.5 1.5', key: 'mouth' }],
]);

/** A spiral: head spinning. */
export const Dizzy = createLucideIcon('dizzy', [
  ['path', { d: 'M12 12a1.5 1.5 0 0 1 3 0 4 4 0 0 1-7.5 1.5 6 6 0 0 1 10.5-6 8 8 0 0 1-6 13.5 9 9 0 0 1-9-9 10 10 0 0 1 4-8', key: 'spiral' }],
]);

/** A person of dashes: there, but not to be seen. */
export const PersonDashed = createLucideIcon('person-dashed', [
  ['circle', { cx: '12', cy: '7', r: '4.5', strokeDasharray: '2.7 2.95', key: 'head' }],
  ['path', { d: 'M4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1', strokeDasharray: '2.8 3.1', key: 'body' }],
]);

/** A person held by a bolt: cannot move. */
export const PersonBolt = createLucideIcon('person-bolt', [
  ['circle', { cx: '9', cy: '7', r: '4', key: 'head' }],
  ['path', { d: 'M2 21v-1a5 5 0 0 1 5-5h3', key: 'body' }],
  ['path', { d: 'm19 10-4 6h6l-4 6', key: 'bolt' }],
]);
