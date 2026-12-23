// Ce que fait le serveur MCP : l'assistant appelle send_email, l'adresse est vérifiée avant l'envoi.
import { attendre, calme, type Jeu } from './outils';

const messagerie: Jeu = (el) => {
  el.innerHTML = `
    <form class="j-demande" novalidate>
      <label>Destinataire <input name="a" type="text" autocomplete="off" spellcheck="false" value="camille@exemple" /></label>
      <label>Message <input name="m" type="text" autocomplete="off" maxlength="80" value="La réunion passe à 15 h." /></label>
      <button class="touche lime">Demander à l'assistant</button>
    </form>
    <div class="j-journal" role="log" aria-live="polite"><p class="j-attente">Démo : aucun e-mail ne part. Essaie avec cette adresse, puis corrige-la.</p></div>`;
  const form = el.querySelector('form')!;
  const journal = el.querySelector<HTMLElement>('.j-journal')!;
  let tour = 0;
  const ligne = (classe: string, qui: string, texte: string) => {
    const p = document.createElement('p');
    p.className = classe;
    const s = document.createElement('span');
    s.textContent = qui;
    p.append(s, texte);
    journal.append(p);
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = ++tour;
    const a = (form.elements.namedItem('a') as HTMLInputElement).value.trim();
    const m = (form.elements.namedItem('m') as HTMLInputElement).value.trim();
    const bonne = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a);
    const pause = async () => {
      if (!calme) await attendre(480);
      return id === tour;
    };
    journal.replaceChildren();
    ligne('', 'Toi', `Écris à ${a || '…'} : ${m || '…'}`);
    if (!(await pause())) return;
    ligne('appel', 'Assistant', `send_email(receiver="${a}", subject="Message", content="${m}")`);
    if (!(await pause())) return;
    ligne(bonne ? 'bon' : 'mauvais', 'Serveur', bonne ? `Email sent successfully to ${a}` : 'Invalid receiver email address');
    if (!(await pause())) return;
    ligne('', 'Assistant', bonne ? "C'est envoyé." : "Cette adresse n'est pas valide, rien n'est parti. Tu peux la corriger ?");
  });
};
export default messagerie;
