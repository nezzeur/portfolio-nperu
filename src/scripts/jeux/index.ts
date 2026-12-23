import type { Jeu } from './outils';
import devinette from './devinette';
import sequenceur from './sequenceur';
import messagerie from './messagerie';
import bombes from './bombes';
import stock from './stock';
import menu from './menu';
import piano from './piano';
import clics from './clics';

const jeux: Record<string, Jeu> = { devinette, sequenceur, messagerie, bombes, stock, menu, piano, clics };

export function monter(place: HTMLElement) {
  const pause = jeux[place.dataset.jeu!](place);
  if (pause) new IntersectionObserver(([e]) => pause(e.isIntersecting), { threshold: 0.2 }).observe(place);
}
