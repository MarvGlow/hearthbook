import type { SyntheticEvent } from 'react';

/** Distance to the edge of the window in px. */
const EDGE = 8;

/**
 * Keeps a dropdown menu (`<details class="menu">`) inside the window: it opens to the left of its
 * button by default and moves to the right when there is no room, e.g. in a narrow window.
 */
function placeMenu(event: SyntheticEvent<HTMLDetailsElement>): void {
  const details = event.currentTarget;
  const items = details.querySelector<HTMLElement>('.menu__items');
  if (!items) return;
  items.style.right = '';
  if (!details.open) return;
  const { left } = items.getBoundingClientRect();
  if (left < EDGE) items.style.right = `${left - EDGE}px`;
}

const closers = new WeakMap<HTMLDetailsElement, () => void>();

/**
 * `onToggle` of a dropdown menu: places it and closes it again on Esc, on a tap next to it and
 * after choosing one of its items.
 */
export function onMenuToggle(event: SyntheticEvent<HTMLDetailsElement>): void {
  placeMenu(event);
  const details = event.currentTarget;
  closers.get(details)?.();
  if (!details.open) return;

  const close = () => {
    closers.get(details)?.();
    details.open = false;
  };
  const onPointerDown = (e: Event) => {
    if (!details.contains(e.target as Node)) close();
  };
  const onClick = (e: Event) => {
    if ((e.target as Element).closest('.menu__items button') && details.contains(e.target as Node)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    close();
    details.querySelector('summary')?.focus();
  };
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  closers.set(details, () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    closers.delete(details);
  });
}
