// Tout le contenu du site est ici. Modifier ce fichier suffit pour mettre le portfolio à jour.

export const contact = {
  email: 'noaperu3@gmail.com',
  github: 'https://github.com/nezzeur',
  linkedin: 'https://www.linkedin.com/in/noa-peru/',
  // Déposer le PDF dans public/ sous ce nom.
  cv: '/CvPeruNoa.pdf',
};

export type Projet = {
  titre: string;
  genre: 'Jeu' | 'Web' | 'Outil';
  /** Objet 3D associé, défini dans src/scripts/objets.ts. */
  objet: string;
  resume: string;
  tech: string;
  /** Noms repris de `stack` : la section Stack s'en sert pour retrouver les projets. */
  stack: string[];
  demo?: { libelle: string; url: string };
  code: string;
};

export const projets: Projet[] = [
  {
    titre: 'LoLdle en ligne',
    objet: 'devinette',
    genre: 'Jeu',
    resume:
      'Un jeu de devinette sur les champions de League of Legends. Comptes joueurs et classement stockés sur Firebase.',
    tech: 'JavaScript, Firebase',
    demo: { libelle: 'Jouer', url: 'https://loldle.noaperu.fr/' },
    stack: ['JavaScript', 'Firebase', 'HTML et CSS', 'Git'],
    code: 'https://github.com/nezzeur/Loldle-online',
  },
  {
    titre: 'Marathon du web',
    objet: 'vinyle',
    genre: 'Web',
    resume:
      "Un blog musical construit en équipe pendant le marathon de l'IUT. Articles, lecteur audio intégré, déploiement automatisé.",
    tech: 'PHP, Laravel, Blade, Tailwind, MySQL',
    stack: ['PHP', 'Laravel', 'Tailwind', 'MySQL', 'GitLab CI/CD', 'HTML et CSS', 'Git'],
    code: 'https://github.com/nezzeur/marathon-web',
  },
  {
    titre: 'Serveur MCP e-mail',
    objet: 'enveloppe',
    genre: 'Outil',
    resume:
      'Un serveur Model Context Protocol qui laisse un assistant IA envoyer des e-mails par SMTP, avec validation des adresses.',
    tech: 'Python, FastMCP, SMTP',
    stack: ['Python', 'Git'],
    code: 'https://github.com/nezzeur/mcp-server-email',
  },
  {
    titre: 'Bomberman',
    objet: 'bombe',
    genre: 'Jeu',
    resume:
      'Un mode solo contre une IA, sur des niveaux générés aléatoirement. Architecture MVC du début à la fin.',
    tech: 'Java, JavaFX',
    stack: ['Java', 'Git'],
    code: 'https://github.com/nezzeur/Bomberman',
  },
  {
    titre: 'O-de-France',
    objet: 'caisses',
    genre: 'Outil',
    resume:
      'Une application de gestion des clients, des commandes et des stocks. Projet de BUT mené à quatre, avec tickets et tests.',
    tech: 'Java, JavaFX',
    stack: ['Java', 'Git'],
    code: 'https://github.com/nezzeur/O-De-France',
  },
  {
    titre: 'Menu Resto Semaine',
    objet: 'cloche',
    genre: 'Web',
    resume:
      "Le site d'un restaurant local. Le menu de la semaine s'ajoute avec un simple fichier texte.",
    tech: 'Hugo, Firebase Hosting, Figma',
    demo: { libelle: 'Voir le site', url: 'https://mrss-33d14.web.app/' },
    stack: ['Firebase', 'HTML et CSS', 'Git'],
    code: 'https://github.com/nezzeur/Site_Restaurant',
  },
  {
    titre: 'Piano virtuel',
    objet: 'piano',
    genre: 'Jeu',
    resume:
      'Un piano jouable au clavier ou à la souris, qui rejoue aussi quelques mélodies connues tout seul.',
    tech: 'JavaScript',
    demo: { libelle: 'Jouer', url: 'https://nezzeur.github.io/Piano/' },
    stack: ['JavaScript', 'HTML et CSS', 'Git'],
    code: 'https://github.com/nezzeur/Piano',
  },
  {
    titre: 'AutoClicker',
    objet: 'curseur',
    genre: 'Outil',
    resume: 'Un auto-clicker de bureau avec raccourci clavier et intervalle réglable.',
    tech: 'C#, Avalonia, .NET 8',
    stack: ['C#', 'Git'],
    code: 'https://github.com/nezzeur/AutoClicker',
  },
];

/** Dépôts publics sans fiche projet, mais qui répondent à la recherche de la section Stack. */
export const ailleurs = [
  { titre: 'Ancien portfolio', genre: 'Web', url: 'https://github.com/nezzeur/portfolio_noa', stack: ['React', 'Vercel'] },
];

export const stack = [
  { nom: 'Langages', elements: ['Java', 'Python', 'PHP', 'JavaScript', 'C#', 'HTML et CSS'] },
  { nom: 'Frameworks', elements: ['Laravel', 'Symfony', 'React', 'Vue', 'Tailwind'] },
  { nom: 'Données', elements: ['PostgreSQL', 'MySQL', 'Firebase'] },
  { nom: 'Outils', elements: ['Docker', 'Git', 'GitLab CI/CD', 'Vercel'] },
];

export const parcours = [
  {
    quand: '2024',
    titre: 'Entrée en BUT Informatique',
    texte: 'Premier dépôt sur GitHub en octobre.',
  },
  {
    quand: '1re année',
    titre: 'Java en équipe',
    texte: 'O-de-France, une appli de gestion menée à quatre. Puis un Bomberman.',
  },
  {
    quand: '2e année',
    titre: 'Le web',
    texte: 'Marathon du web en Laravel, LoLdle en ligne, premier serveur MCP.',
  },
  {
    quand: '3e année',
    titre: 'Alternance',
    texte: "Une moitié du temps à l'IUT, l'autre en entreprise.",
    enCours: true,
  },
];
