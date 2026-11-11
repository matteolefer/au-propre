/**
 * Pages par concours, pour le référencement : les règles de forme du dossier
 * RAEP et leurs sources, ce qui varie selon la section, les erreurs relevées
 * par les jurys. Aucune règle propre à une page : les règles et leurs sources
 * viennent de rules.fr.ts. Chaque point ajouté ici cite ses sources, prises
 * dans SOURCES (docs/SPEC.md §10) ou dans la page officielle des sections 2027.
 *
 * Le calendrier S3 ne couvre pas le CPE : sa page ne donne pas de date de dépôt.
 * Aucun rapport de jury du CAPLP ni du CAPET n'a encore été lu en entier : leurs
 * pages reprennent les constats des jurys du CAPES interne, en le disant.
 */
import { SESSION_ATTENDUE } from '../checker/measure';
import { CONCOURS_CPE, sourcesDe } from '../checker/rules/commun';
import { DISCIPLINE_HISTOIRE_GEOGRAPHIE } from '../checker/rules/R18-hggsp';
import type { Source } from '../checker/types';
import { SECTIONS_SANS_RAEP, SOURCE_SECTIONS, trouverConcours } from './concours.fr';
import { GROUPES_REGLES, SOURCES, TEXTES_REGLES, type IdRegleExpliquee } from './rules.fr';
import { SESSION } from './session';
import { PAGES_DU_SITE, type PageDuSite } from './site';

/** Espace insécable (avant « : », entre nombre et unité, dans les guillemets). */
const ESP = '\u00A0';
const ANNEE = SESSION_ATTENDUE;

/** Date affichée sous le titre des pages par concours. */
export const MISE_A_JOUR = `11${ESP}novembre 2026`;

/** Un point affiché sur une page, avec ses sources. */
export interface Point {
  texte: string;
  sources: readonly Source[];
}

export interface PageConcours {
  page: PageDuSite;
  /** Nom court, dans le pied de page. */
  nom: string;
  /** Texte du lien depuis la page des règles. */
  lien: string;
  h1: string;
  chapo: string;
  /** Identifiants des concours du vérificateur couverts par la page (concours.fr.ts). */
  concours: readonly string[];
  sections: {
    titre: string;
    intro: string;
    points: readonly Point[];
    /** Pages où se trouvent les particularités de chaque section (CAER : celles du concours public). */
    voirAussi?: readonly PageDuSite[];
  };
  erreurs: { intro: Point; points: readonly Point[] };
}

// --- Tableau « En bref », partagé avec la page des règles ------------------------

export interface LigneEnBref {
  regle: string;
  valeur: string;
}

const LIGNES_PRESENTATION: readonly LigneEnBref[] = [
  { regle: 'Première partie (parcours)', valeur: '2 pages au plus' },
  { regle: 'Seconde partie (analyse)', valeur: '6 pages au plus' },
  { regle: 'Annexes', valeur: 'Facultatives, 1 ou 2 exemples, 10 pages au plus' },
  { regle: 'Police', valeur: 'Arial 11' },
  { regle: 'Interligne', valeur: 'Simple' },
  { regle: 'Format', valeur: 'A4 (21 × 29,7 cm)' },
  { regle: 'Marges gauche et droite', valeur: '2,5 cm' },
  { regle: 'En-tête et pied de page', valeur: '1,25 cm du bord' },
  { regle: 'Paragraphes', valeur: 'Sans retrait' },
  { regle: 'Fichier', valeur: 'Un seul PDF, nommé à vos nom et prénom' },
];

/**
 * Lignes du tableau « En bref ». Le calendrier S3 ne couvre pas le concours de
 * CPE : pour lui, la date de dépôt n'est pas donnée.
 */
export function lignesEnBref(cpe: boolean): LigneEnBref[] {
  const depot = cpe
    ? 'Avant la date limite indiquée dans votre espace Cyclades'
    : `Dans Cyclades, rubrique «${ESP}Mes justificatifs${ESP}», au plus tard le ${SESSION.cloture.date} à ${SESSION.cloture.heure}`;
  return [...LIGNES_PRESENTATION, { regle: 'Dépôt', valeur: depot }];
}

export function sourcesEnBref(cpe: boolean): Source[] {
  return cpe ? [SOURCES.S10, SOURCES.S11, SOURCES.S4] : [SOURCES.S1, SOURCES.S2, SOURCES.S3, SOURCES.S4];
}

// --- Points communs ---------------------------------------------------------------

const INTRO_SECTIONS = `Les particularités de certaines sections, avec leur source. Le rapport de jury de votre section précise souvent ses attentes${ESP}: lisez-le aussi.`;

function sectionsOuvertes(concours: string): Point {
  return {
    texte: `Les sections du ${concours} ouvertes en ${ANNEE} sont listées sur la page officielle des sections et options des concours.`,
    sources: [SOURCE_SECTIONS],
  };
}

function caerIdentique(caer: string): Point {
  return {
    texte: `Dans l’enseignement privé, les épreuves du ${caer} sont identiques${ESP}: le dossier suit les mêmes règles.`,
    sources: [SOURCES.S1],
  };
}

const HISTOIRE_GEOGRAPHIE_2026 = `En histoire-géographie, en 2026, 112 dossiers sur 1${ESP}252 n’ont pas été évalués${ESP}: 96 hors norme et 16 pour erreur d’inscription.`;

/** Erreurs relevées par les rapports de jury du CAPES interne (S5 à S9). */
const ERREURS_CAPES: readonly Point[] = [
  {
    texte: `Dépasser 2${ESP}pages pour la première partie ou 6 pour la seconde, ou réduire la police ou les marges pour gagner de la place${ESP}: le dossier est hors norme et n’est pas évalué.`,
    sources: [SOURCES.S5, SOURCES.S7],
  },
  {
    texte: `Joindre plus de 10${ESP}pages d’annexes, ou des annexes qui prolongent l’analyse${ESP}: le dossier peut être déclaré hors norme, et les annexes ne sont pas lues au-delà de 10${ESP}pages.`,
    sources: [SOURCES.S5, SOURCES.S6],
  },
  {
    texte: `Ne pas signer le dossier, omettre la page de couverture, la remplir mal ou prendre celle d’une autre année${ESP}: le dossier est hors norme.`,
    sources: [SOURCES.S5, SOURCES.S6],
  },
  {
    texte: `Analyser une séquence d’une autre discipline que celle choisie à l’inscription${ESP}: le dossier est écarté.`,
    sources: [SOURCES.S5],
  },
  {
    texte: `Ajouter un sommaire ou un CV${ESP}: les jurys les jugent inutiles, et ils occupent des pages comptées.`,
    sources: [SOURCES.S5, SOURCES.S7],
  },
  {
    texte: `Joindre une lettre de recommandation ou un rapport d’inspection ou de visite-conseil${ESP}: le dossier est écarté.`,
    sources: [SOURCES.S9],
  },
  {
    texte: `Renvoyer à des liens ou à des QR codes${ESP}: le jury ne les consulte pas.`,
    sources: [SOURCES.S6],
  },
  {
    texte: `Exporter en PDF sans vérifier la pagination${ESP}: l’export peut faire dépasser les limites.`,
    sources: [SOURCES.S5],
  },
  {
    texte: `Laisser des élèves identifiables${ESP}: ils doivent être anonymisés dans le texte et les annexes.`,
    sources: [SOURCES.S5, SOURCES.S7],
  },
  {
    texte: `Citer sans guillemets ni référence${ESP}: la citation est traitée comme un plagiat, qui écarte le dossier avec la note de 1/20.`,
    sources: [SOURCES.S5],
  },
];

/** Introduction des erreurs sur les pages du CAPLP et du CAPET : constats venus des jurys du CAPES. */
function erreursVenuesDuCapes(concours: string): Point {
  return {
    texte: `Ces erreurs sont relevées par les jurys du CAPES interne, dont le dossier suit les mêmes règles de forme. Le rapport de jury de votre section précise les attentes propres au ${concours}${ESP}: lisez-le aussi.`,
    sources: [SOURCES.S2],
  };
}

// --- Les cinq pages -----------------------------------------------------------------

function h1(concours: string): string {
  return `Dossier RAEP ${concours} ${ANNEE}${ESP}: les règles de forme à respecter`;
}

function chapo(concours: string): string {
  return `Au ${concours}, la forme du dossier RAEP est vérifiée avant son contenu${ESP}: un dossier hors norme n’est pas évalué. Voici les règles de la session ${ANNEE}, avec leurs sources, ce qui varie selon la section et les erreurs que relèvent les jurys.`;
}

/** Dans l'ordre du sitemap et du pied de page. */
export const PAGES_CONCOURS: readonly PageConcours[] = [
  {
    page: PAGES_DU_SITE.capesInterne,
    nom: 'CAPES interne',
    lien: 'Le dossier RAEP du CAPES interne',
    h1: h1('CAPES interne'),
    chapo: chapo('CAPES interne'),
    concours: ['capes-interne'],
    sections: {
      titre: 'Ce qui varie selon la section',
      intro: INTRO_SECTIONS,
      points: [
        { texte: SECTIONS_SANS_RAEP.texte, sources: [SOURCES.S2, SECTIONS_SANS_RAEP.source] },
        {
          texte: `En lettres classiques, le dossier porte sur le français ou sur une langue ancienne (latin ou grec), au choix au moment de l’inscription.`,
          sources: [SOURCES.S1],
        },
        {
          texte: `En histoire-géographie, un dossier qui porte sur une autre discipline que celle de l’inscription, ou sur l’enseignement de spécialité HGGSP, est irrecevable.`,
          sources: [SOURCES.S5],
        },
        {
          texte: `En histoire-géographie, les travaux en langue étrangère ou régionale placés en annexe sont traduits en français, sinon le jury déclare le dossier hors norme.`,
          sources: [SOURCES.S5],
        },
        {
          texte: `En lettres, le jury rappelle de paginer le dossier et recommande d’écrire les titres à la taille du texte. Il juge «${ESP}assez rédhibitoire${ESP}» une seconde partie présentée en liste à puces.`,
          sources: [SOURCES.S8],
        },
        {
          texte: 'En arts plastiques, le jury relève que les couleurs excessives gênent la lecture.',
          sources: [SOURCES.S7],
        },
        sectionsOuvertes('CAPES interne'),
        caerIdentique('CAER-CAPES'),
      ],
    },
    erreurs: {
      intro: { texte: `Ces erreurs reviennent dans les rapports de jury du CAPES interne. ${HISTOIRE_GEOGRAPHIE_2026}`, sources: [SOURCES.S5] },
      points: ERREURS_CAPES,
    },
  },
  {
    page: PAGES_DU_SITE.caplpInterne,
    nom: 'CAPLP interne',
    lien: 'Le dossier RAEP du CAPLP interne',
    h1: h1('CAPLP interne'),
    chapo: chapo('CAPLP interne'),
    concours: ['caplp-interne'],
    sections: {
      titre: 'Ce qui varie selon la section',
      intro: INTRO_SECTIONS,
      points: [
        {
          texte: `Le dossier RAEP est l’épreuve d’admissibilité du CAPLP interne dans toutes les sections sauf métiers de l’alimentation, avec les mêmes règles de forme.`,
          sources: [SOURCES.S2],
        },
        sectionsOuvertes('CAPLP interne'),
        caerIdentique('CAER-CAPLP'),
      ],
    },
    erreurs: { intro: erreursVenuesDuCapes('CAPLP interne'), points: ERREURS_CAPES },
  },
  {
    page: PAGES_DU_SITE.capetInterne,
    nom: 'CAPET interne',
    lien: 'Le dossier RAEP du CAPET interne',
    h1: h1('CAPET interne'),
    chapo: chapo('CAPET interne'),
    concours: ['capet-interne'],
    sections: {
      titre: 'Ce qui varie selon la section',
      intro: INTRO_SECTIONS,
      points: [
        {
          texte: 'Le dossier RAEP est l’épreuve d’admissibilité du CAPET interne dans toutes ses sections, avec les mêmes règles de forme.',
          sources: [SOURCES.S2],
        },
        sectionsOuvertes('CAPET interne'),
        caerIdentique('CAER-CAPET'),
      ],
    },
    erreurs: { intro: erreursVenuesDuCapes('CAPET interne'), points: ERREURS_CAPES },
  },
  {
    page: PAGES_DU_SITE.caer,
    nom: 'CAER',
    lien: 'Le dossier RAEP des CAER (enseignement privé)',
    h1: h1('CAER'),
    chapo: `Le CAER-CAPES, le CAER-CAPLP et le CAER-CAPET sont les concours de l’enseignement privé. Leur dossier RAEP suit les règles des concours internes du public${ESP}: un dossier hors norme n’est pas évalué. Voici ces règles pour la session ${ANNEE}, avec leurs sources.`,
    concours: ['caer-capes', 'caer-caplp', 'caer-capet'],
    sections: {
      titre: 'Ce qui varie selon le concours',
      intro: `Le CAER suit en tout le concours public correspondant.`,
      points: [
        {
          texte: `Les épreuves du CAER sont identiques à celles du concours de l’enseignement public${ESP}: le dossier du CAER-CAPES, du CAER-CAPLP et du CAER-CAPET suit les mêmes règles que celui du CAPES, du CAPLP et du CAPET internes.`,
          sources: [SOURCES.S1],
        },
      ],
      voirAussi: [PAGES_DU_SITE.capesInterne, PAGES_DU_SITE.caplpInterne, PAGES_DU_SITE.capetInterne],
    },
    erreurs: {
      intro: {
        texte: `Ces erreurs reviennent dans les rapports de jury du CAPES interne et du CAER-CAPES. ${HISTOIRE_GEOGRAPHIE_2026}`,
        sources: [SOURCES.S5],
      },
      points: ERREURS_CAPES,
    },
  },
  {
    page: PAGES_DU_SITE.cpeInterne,
    nom: 'CPE interne',
    lien: 'Le dossier RAEP du concours interne de CPE',
    h1: h1('CPE interne'),
    chapo: `Le concours interne de conseiller principal d’éducation a lui aussi un dossier RAEP, dont la forme est vérifiée avant le contenu. Voici les règles de la session ${ANNEE}, avec leurs sources et les constats du jury.`,
    concours: [CONCOURS_CPE],
    sections: {
      titre: 'Ce qui est propre au concours de CPE',
      intro: `Ces points viennent de la page du concours et du rapport du jury 2026.`,
      points: [
        {
          texte: `Le dossier suit la même présentation que celui des concours d’enseignants${ESP}: Arial 11, interligne simple, format A4, marges de 2,5${ESP}cm, en-tête et pied de page à 1,25${ESP}cm du bord, sans retrait. La première partie compte 2${ESP}pages au plus, la seconde 6${ESP}pages au plus.`,
          sources: [SOURCES.S10, SOURCES.S11],
        },
        {
          texte: 'La seconde partie porte sur une situation d’éducation observée en collège ou en lycée.',
          sources: [SOURCES.S10, SOURCES.S11],
        },
        {
          texte: `Le rapport du jury 2026 ne parle ni de pagination ni de couleur du texte${ESP}: ces deux points sont donnés comme bonnes pratiques, recommandées par les jurys d’autres concours.`,
          sources: [SOURCES.S11, SOURCES.S8, SOURCES.S7],
        },
      ],
    },
    erreurs: {
      intro: {
        texte: `En 2026, 8${ESP}% des dossiers RAEP du CPE interne ont été écartés pour leur forme. Le rapport du jury relève notamment ces erreurs.`,
        sources: [SOURCES.S11],
      },
      points: [
        { texte: `Dépasser le nombre de pages, par partie ou au total${ESP}: le dossier est exclu.`, sources: [SOURCES.S11] },
        {
          texte: `Joindre plus de 10${ESP}pages d’annexes${ESP}: le jury ne prend pas en considération les annexes au-delà.`,
          sources: [SOURCES.S11],
        },
        {
          texte: `Joindre une appréciation sur le candidat ou une recommandation, quelle qu’en soit la forme${ESP}: le dossier ne doit en contenir aucune.`,
          sources: [SOURCES.S11],
        },
        { texte: `Joindre un CV en annexe${ESP}: le rapport du jury le proscrit.`, sources: [SOURCES.S11] },
      ],
    },
  },
];

// --- Règles affichées sur chaque page ----------------------------------------------

/** Vrai pour la page du concours de CPE : sources et précisions propres au concours. */
export function estPageCpe(infos: PageConcours): boolean {
  return infos.concours.includes(CONCOURS_CPE);
}

/** Règles de la page, dans l'ordre de la page des règles. R18 seulement si l'histoire-géographie fait partie des disciplines. */
export function reglesDeLaPage(infos: PageConcours): IdRegleExpliquee[] {
  const histoireGeographie = infos.concours.some((id) =>
    trouverConcours(id)?.disciplines.some((discipline) => discipline.id === DISCIPLINE_HISTOIRE_GEOGRAPHIE),
  );
  return GROUPES_REGLES.flatMap((groupe) => groupe.regles).filter((id) => id !== 'R18' || histoireGeographie);
}

/** Sources d'une règle sur la page : celles du concours de CPE quand elles existent, comme dans le rapport. */
export function sourcesDeLaRegle(id: IdRegleExpliquee, infos: PageConcours): Source[] {
  return sourcesDe(TEXTES_REGLES[id], { concours: infos.concours[0] ?? null, discipline: null, nomFichier: null });
}

/** Toutes les sources citées sur la page, sans doublon, dans l'ordre de SOURCES puis les autres. */
export function sourcesDeLaPage(infos: PageConcours): Source[] {
  const cpe = estPageCpe(infos);
  const citees = [
    ...sourcesEnBref(cpe),
    ...reglesDeLaPage(infos).flatMap((id) => sourcesDeLaRegle(id, infos)),
    ...infos.sections.points.flatMap((point) => point.sources),
    ...infos.erreurs.intro.sources,
    ...infos.erreurs.points.flatMap((point) => point.sources),
  ];
  const urls = new Set(citees.map((source) => source.url));
  const ordre: Source[] = [...Object.values(SOURCES), SOURCE_SECTIONS];
  return ordre.filter((source) => urls.has(source.url));
}
