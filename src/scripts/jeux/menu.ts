// Le principe du site : un fichier texte à gauche, le menu de la semaine à droite.
import type { Jeu } from './outils';

const DEPART = `lundi: lasagnes maison
mardi: poulet basquaise
mercredi: fermé
jeudi: curry de légumes
vendredi: moules frites`;

const menu: Jeu = (el) => {
  el.innerHTML = `
    <div class="j-fichier">
      <label for="j-menu">menu.txt</label>
      <textarea id="j-menu" rows="6" spellcheck="false" maxlength="400"></textarea>
    </div>
    <div class="j-carte"><p class="j-titre">Menu de la semaine</p><dl></dl></div>`;
  const texte = el.querySelector('textarea')!;
  const liste = el.querySelector('dl')!;
  function dessiner() {
    const lignes = texte.value.split('\n').filter((l) => l.trim()).slice(0, 7);
    liste.replaceChildren(
      ...lignes.map((l) => {
        const i = l.indexOf(':');
        const bloc = document.createElement('div');
        const jour = document.createElement('dt');
        const plat = document.createElement('dd');
        jour.textContent = (i < 0 ? l : l.slice(0, i)).trim();
        plat.textContent = i < 0 ? '…' : l.slice(i + 1).trim() || '…';
        bloc.classList.toggle('ferme', /^ferm/i.test(plat.textContent));
        bloc.append(jour, plat);
        return bloc;
      }),
    );
  }
  texte.value = DEPART;
  texte.addEventListener('input', dessiner);
  dessiner();
};
export default menu;
