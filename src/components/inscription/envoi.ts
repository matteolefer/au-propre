/**
 * Inscription facultative par e-mail : contrôle de la saisie et envoi au
 * formulaire Brevo depuis nos pages, sans script, style ni police de Brevo.
 * Module sans React : partagé par l'encart du rapport et par la version
 * compacte de la page des règles.
 *
 * Rien ne part avant l'envoi du formulaire, qui vaut consentement. Seuls partent
 * l'adresse, la ou les listes, le champ piège (vide) et la langue : jamais un
 * élément du dossier ni du rapport. Ni cookie (credentials: 'omit') ni référent.
 *
 * Protocole repris du script du code d'intégration Brevo : POST en FormData sur
 * l'adresse du formulaire suivie de « ?isAjax=1 », réponse JSON
 * { success, errors?: { CHAMP: message } }. Brevo autorise l'origine du site (CORS).
 */
import { SITE, type ListeInscription } from '../../content/site';

export interface Saisie {
  email: string;
  /** La liste de la période (champ caché), puis celle de la case cochée, s'il y a lieu. */
  listes: readonly ListeInscription[];
  /** Valeur du champ piège, vide pour une personne : Brevo refuse l'envoi s'il est rempli. */
  piege?: string;
}

/** « adresse-refusee » : Brevo a refusé l'adresse, malgré notre contrôle. */
export type ResultatEnvoi = 'envoyee' | 'adresse-refusee' | 'echec';

/** Contrôle simple : le reste est vérifié par Brevo. */
const ADRESSE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Vrai si l'adresse peut partir. Seul champ à remplir du formulaire. */
export function adresseValide(email: string): boolean {
  return ADRESSE.test(email.trim());
}

/** Champs envoyés à Brevo, dans l'ordre du code d'intégration. */
export function champsEnvoyes(saisie: Saisie): [string, string][] {
  const { champs, listes } = SITE.inscription;
  return [
    [champs.email, saisie.email.trim()],
    ...saisie.listes.map((liste): [string, string] => [champs.listes, listes[liste]]),
    [champs.piege, saisie.piege ?? ''],
    [champs.langue, 'fr'],
  ];
}

/** Adresse d'envoi : celle du formulaire, en mode « réponse JSON ». */
export function adresseEnvoi(): string {
  return `${SITE.inscription.formulaireUrl}?isAjax=1`;
}

/** Envoie une saisie dont l'adresse a été contrôlée par adresseValide(). Ne lève jamais d'exception. */
export async function envoyerInscription(saisie: Saisie, envoyer: typeof fetch = fetch): Promise<ResultatEnvoi> {
  const corps = new FormData();
  for (const [nom, valeur] of champsEnvoyes(saisie)) corps.append(nom, valeur);
  try {
    const reponse = await envoyer(adresseEnvoi(), {
      method: 'POST',
      body: corps,
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    });
    // Brevo répond en JSON, y compris quand il refuse la saisie.
    const reponseJson = (await reponse.json()) as { success?: unknown; errors?: Record<string, unknown> } | null;
    if (reponseJson?.success === true) return 'envoyee';
    if (reponseJson?.errors && SITE.inscription.champs.email in reponseJson.errors) return 'adresse-refusee';
    return 'echec';
  } catch {
    return 'echec';
  }
}
