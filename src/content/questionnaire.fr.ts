/**
 * Textes du questionnaire sur les besoins pour l'oral : page /questionnaire/,
 * encarts de l'accueil et du rapport, section de la politique de confidentialité.
 * Typographie : apostrophe ’, espace insécable avant « : », espace fine
 * insécable avant « ! », signe moins (−) et espace insécable dans « −15 % ».
 */
import { PAGES_DU_SITE, SITE } from './site';

const ESP = '\u00A0';
const FINE = '\u202F';

export const QUESTIONNAIRE = {
  /** Nom de l'encart pour les lecteurs d'écran. */
  nom: 'Questionnaire sur l’oral',
  puces: [
    '10 questions, presque tout en clics',
    `−15${ESP}% sur votre premier achat au lancement de nos outils payants`,
    'Le guide gratuit des questions du jury sur le dossier, dès sa sortie',
  ],
  bouton: 'Répondre au questionnaire',
  mention: `Questionnaire hébergé par ${SITE.questionnaire.service}. ${SITE.nom} est indépendant, non affilié au ministère.`,
  confidentialite: 'Politique de confidentialité',
  ferme: `Le questionnaire est fermé. Merci à tous${FINE}!`,
  /** Lien court, sous le bouton du hero et en fin d'accueil. */
  lienCourt: `Questionnaire sur l’oral (3${ESP}minutes)`,
  /** Texte du lien des encarts de l'accueil et du rapport. */
  encart: `3${ESP}minutes pour nous dire ce qui vous aiderait à l’oral${ESP}: −15${ESP}% au lancement de nos outils payants.`,
  nouvelOnglet: '(nouvel onglet)',
} as const;

/** Adresse de la page du questionnaire depuis un lien du site, avec sa source (?src=). */
export function cheminQuestionnaire(src: 'accueil' | 'accueil-hero' | 'accueil-fin' | 'rapport'): string {
  return `${PAGES_DU_SITE.questionnaire.chemin}?src=${src}`;
}
