import type { SyntheticEvent } from 'react';

/**
 * Keeps a dropdown menu (`<details class="menu">`) inside the window: it opens to the left of its
 * button by default and flips to the right when there is no room, e.g. in a narrow window.
 */
export function placeMenu(event: SyntheticEvent<HTMLDetailsElement>): void {
  const details = event.currentTarget;
  const items = details.querySelector<HTMLElement>('.menu__items');
  if (!items) return;
  items.classList.remove('menu__items--start');
  if (!details.open) return;
  if (items.getBoundingClientRect().left < 0) items.classList.add('menu__items--start');
}
