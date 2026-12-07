/**
 * Questionnaire hébergé par Tally : période d'ouverture et lien avec la source.
 * Module sans dépendance : partagé par la page /questionnaire/, l'encart du
 * rapport et le script des pages statiques, qui lit l'adresse et la date de
 * fin dans les attributs data-* (même logique que SESSION.rappel).
 */

/** Source envoyée à Tally quand la page n'en reçoit pas de valide. */
export const SOURCE_PAR_DEFAUT = 'site';

/** Paramètre ?src= de la page accepté : lettres, chiffres et tiret, 20 caractères au plus. */
const SOURCE_VALIDE = /^[A-Za-z0-9-]{1,20}$/;

/** Vrai si l'adresse du questionnaire est renseignée (en https). */
export function questionnaireRenseigne(url: string): boolean {
  return /^https:\/\/\S+$/.test(url);
}

/** Vrai si l'adresse est renseignée et que la date de fin n'est pas atteinte (date illisible : fermé). */
export function questionnaireOuvert(url: string, finLe: string, maintenant: Date = new Date()): boolean {
  return questionnaireRenseigne(url) && maintenant.getTime() < Date.parse(finLe);
}

/** La source à transmettre : le paramètre ?src= s'il est valide, sinon « site ». */
export function sourceValide(src: string | null | undefined): string {
  return src && SOURCE_VALIDE.test(src) ? src : SOURCE_PAR_DEFAUT;
}

/** Adresse du questionnaire, avec la source dans le champ caché « source » de Tally. */
export function lienQuestionnaire(url: string, src?: string | null): string {
  const lien = new URL(url);
  lien.searchParams.set('source', sourceValide(src));
  return lien.href;
}
