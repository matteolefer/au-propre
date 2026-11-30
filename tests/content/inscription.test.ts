/**
 * Inscription facultative par e-mail : un seul champ, l'envoi vaut consentement.
 * Mêmes noms de champs que le code d'intégration Brevo (sans case d'accord) ;
 * l'envoi ne transmet que l'adresse, la ou les listes, le champ piège et la langue.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { adresseEnvoi, adresseValide, champsEnvoyes, envoyerInscription, type Saisie } from '../../src/components/inscription/envoi';
import { Inscription } from '../../src/components/verificateur/Inscription';
import { PanneauRappel } from '../../src/components/verificateur/PanneauRappel';
import { INSCRIPTION, textesInscription } from '../../src/content/interface.fr';
import { rappelEnvoye, SESSION } from '../../src/content/session';
import { origineInscription, SITE } from '../../src/content/site';
import { erreursTypographiques } from '../helpers/typographie';

/** Juste avant et juste à l'heure de l'envoi du rappel : 1er décembre 2026, 18 h à Paris (17 h UTC). */
const AVANT_ENVOI = new Date('2026-12-01T16:59:59Z');
const ENVOI = new Date('2026-12-01T17:00:00Z');

function rendu(maintenant: Date, envoyee = false): string {
  return renderToStaticMarkup(
    createElement(Inscription, { variante: 'haut', envoyee, onEnvoyee: () => undefined, maintenant }),
  );
}

/** Balises d'ouverture d'un type donné. */
function balises(html: string, nom: string): string[] {
  return [...html.matchAll(new RegExp(`<${nom} [^>]*>`, 'g'))].map((m) => m[0]);
}

/** type, name et value de chaque champ, dans l'ordre. */
function champs(html: string): { type: string | null; name: string | null; value: string | null }[] {
  return balises(html, 'input').map((balise) => {
    const attribut = (nom: string) => balise.match(new RegExp(` ${nom}="([^"]*)"`))?.[1] ?? null;
    return { type: attribut('type'), name: attribut('name'), value: attribut('value') };
  });
}

const SAISIE: Saisie = { email: ' prenom.nom@exemple.fr ', listes: ['rappel'] };

describe('encart d’inscription', () => {
  const html = rendu(AVANT_ENVOI);

  it('textes : rappel avant la clôture, date tirée de la configuration de la session', () => {
    expect(html).toContain('Recevez un rappel avant la clôture');
    expect(html).toContain(`Le dépôt dans Cyclades ferme le ${SESSION.cloture.date} à ${SESSION.cloture.heure}.`);
    expect(html).toContain('Nous vous envoyons un e-mail de rappel le 1er\u00A0décembre.');
    expect(html).toContain('Votre e-mail n’est jamais lié à votre dossier.');
    expect(SESSION.cloture.dateCourte).toBe('3\u00A0décembre');
    expect(SESSION.rappel.date).toBe('1er\u00A0décembre');
  });

  it('formulaire natif envoyé à l’adresse du code d’intégration, sans iframe, script ni style de Brevo', () => {
    const formulaires = balises(html, 'form');
    expect(formulaires).toHaveLength(1);
    expect(formulaires[0]).toContain(` action="${SITE.inscription.formulaireUrl}" method="post"`);
    // Messages du site plutôt que les bulles du navigateur (React écrit l'attribut « noValidate »).
    expect(formulaires[0]).toMatch(/ novalidate=""/i);
    expect(html).not.toMatch(/<iframe|<script|<link|<style|sibforms\.com\/forms/);
  });

  it('un seul champ à remplir ; ni case, ni case d’accord, ni liste choisie d’avance', () => {
    expect(champs(html)).toEqual([
      { type: 'email', name: 'EMAIL', value: '' },
      { type: 'text', name: 'email_address_check', value: '' },
      { type: 'hidden', name: 'locale', value: 'fr' },
    ]);
    expect(html).not.toMatch(/checkbox|OPT_IN|J’accepte|lists_27/);
  });

  it('deux choix explicites, de même style : « Rappel et nouveautés », puis « Rappel seul »', () => {
    expect(INSCRIPTION.avantRappel.choix).toEqual([
      { libelle: 'Rappel et nouveautés', listes: ['rappel', 'nouveautes'] },
      { libelle: 'Rappel seul', listes: ['rappel'] },
    ]);
    // Boutons simples : la touche Entrée ne vaut pas choix (aucun bouton d'envoi par défaut).
    expect(html).toContain(
      '<button type="button" class="v-bouton v-bouton--secondaire">Rappel et nouveautés</button><button type="button" class="v-bouton v-bouton--secondaire">Rappel seul</button>',
    );
    expect(html).not.toContain('type="submit"');
  });

  it('« Pas de spam » : le rythme exact, sous les boutons, avec le lien vers la politique de confidentialité', () => {
    expect(html).toContain(
      '<p class="v-formulaire-inscription__information">Pas de spam\u00A0: le rappel le 1er\u00A0décembre, puis un e-mail seulement à la sortie d’un nouvel outil d’Au propre, gratuit ou payant, comme la préparation à l’oral. Désinscription en un clic. <a href="/confidentialite/#inscription">Politique de confidentialité</a></p>',
    );
  });

  it('champ piège caché aux personnes et aux lecteurs d’écran, hors du parcours au clavier', () => {
    const piege = html.match(/<div class="v-formulaire-inscription__piege" aria-hidden="true">(<input [^>]*>)<\/div>/)?.[1] ?? '';
    expect(piege).toContain('name="email_address_check"');
    expect(piege).toContain('tabindex="-1"');
    expect(piege).toContain('value=""');
  });

  it('après l’envoi du rappel : un seul choix, les nouveautés', () => {
    const apres = rendu(ENVOI);
    expect(apres).toContain('Recevez les nouveautés d’Au propre');
    expect(apres).toContain('Un e-mail à la sortie de chaque nouvel outil, comme la préparation à l’oral.');
    expect(balises(apres, 'button')).toHaveLength(1);
    expect(apres).toContain('>Recevoir les nouveautés</button>');
    expect(apres).toContain('Pas de spam\u00A0: un e-mail seulement à la sortie d’un nouvel outil d’Au propre, gratuit ou payant.');
    expect(apres).not.toMatch(/rappel|clôture|1er/i);
    expect(INSCRIPTION.apresRappel.choix).toEqual([{ libelle: 'Recevoir les nouveautés', listes: ['nouveautes'] }]);
  });

  it('une fois l’inscription envoyée : la confirmation remplace le formulaire', () => {
    const envoyee = rendu(AVANT_ENVOI, true);
    expect(envoyee).not.toContain('<form');
    expect(envoyee).toContain('C’est noté\u202F! Un e-mail de confirmation vient de vous être envoyé.');
    expect(envoyee).toContain('role="status"');
  });

  it('envoi du rappel le 1er décembre 2026 à 18 h, heure de Paris', () => {
    expect(new Date(SESSION.rappel.iso).toISOString()).toBe('2026-12-01T17:00:00.000Z');
    expect(rappelEnvoye(AVANT_ENVOI)).toBe(false);
    expect(rappelEnvoye(ENVOI)).toBe(true);
    expect(textesInscription(AVANT_ENVOI)).toBe(INSCRIPTION.avantRappel);
    expect(textesInscription(ENVOI)).toBe(INSCRIPTION.apresRappel);
  });

  it('typographie française de tous les textes de l’inscription et du bandeau', () => {
    const textes = [
      ...[INSCRIPTION.avantRappel, INSCRIPTION.apresRappel].flatMap((t) => [
        t.titre,
        t.texte,
        t.mention,
        t.mentionCourte,
        ...t.choix.map((choix) => choix.libelle),
      ]),
      ...Object.values(INSCRIPTION.formulaire),
      ...Object.values(INSCRIPTION.panneau),
      INSCRIPTION.independance,
    ];
    expect(textes.flatMap(erreursTypographiques)).toEqual([]);
  });
});

describe('bandeau de rappel', () => {
  const rendre = (envoyee: boolean) =>
    renderToStaticMarkup(
      createElement(PanneauRappel, {
        textes: INSCRIPTION.avantRappel,
        envoyee,
        onEnvoyee: () => undefined,
        onFermer: () => undefined,
      }),
    );
  const html = rendre(false);

  it('la question, puis le formulaire lui-même : les deux choix et « Non merci », trois boutons de même style', () => {
    expect(INSCRIPTION.panneau.question).toBe('Voulez-vous un rappel avant la clôture du 3\u00A0décembre\u202F?');
    expect(html).toContain(INSCRIPTION.panneau.question);
    expect(champs(html)[0]).toEqual({ type: 'email', name: 'EMAIL', value: '' });
    expect(balises(html, 'button')).toEqual(Array(3).fill('<button type="button" class="v-bouton v-bouton--secondaire">'));
    expect(html).toMatch(/>Rappel et nouveautés<\/button><button [^>]*>Rappel seul<\/button><button [^>]*>Non merci<\/button>/);
    // Version courte de la mention : le bandeau doit tenir dans 40 % de l'écran d'un téléphone.
    expect(html).toContain('Pas de spam\u00A0: un e-mail par nouvel outil, gratuit ou payant. Désinscription en un clic.');
  });

  it('libellé du champ conservé pour les lecteurs d’écran', () => {
    expect(html).toMatch(/<label class="v-visuellement-cache" for="[^"]+-email">Votre adresse e-mail<\/label>/);
  });

  it('après un envoi depuis le bandeau : la confirmation, et « Fermer »', () => {
    const envoyee = rendre(true);
    expect(envoyee).toContain('C’est noté\u202F! Un e-mail de confirmation vient de vous être envoyé.');
    expect(envoyee).toContain('>Fermer</button>');
    expect(envoyee).not.toContain('<form');
  });

  it('non modal : ni dialogue, ni voile, ni focus imposé', () => {
    expect(html).not.toMatch(/role="dialog"|aria-modal|autofocus|<dialog/i);
  });
});

describe('envoi de l’inscription', () => {
  it('adresse à corriger', () => {
    expect(adresseValide(' prenom.nom@exemple.fr ')).toBe(true);
    expect(adresseValide('')).toBe(false);
    expect(adresseValide('prenom.nom@exemple')).toBe(false);
    expect(adresseValide('prenom nom@exemple.fr')).toBe(false);
  });

  it('champs envoyés : ceux du code d’intégration, sans case d’accord, et rien d’autre', () => {
    expect(champsEnvoyes(SAISIE)).toEqual([
      ['EMAIL', 'prenom.nom@exemple.fr'],
      ['lists_27[]', '4'],
      ['email_address_check', ''],
      ['locale', 'fr'],
    ]);
    expect(champsEnvoyes({ ...SAISIE, listes: ['rappel', 'nouveautes'], piege: 'robot' })).toEqual([
      ['EMAIL', 'prenom.nom@exemple.fr'],
      ['lists_27[]', '4'],
      ['lists_27[]', '5'],
      ['email_address_check', 'robot'],
      ['locale', 'fr'],
    ]);
  });

  it('POST vers l’adresse du formulaire en mode JSON, sans cookie ni référent', async () => {
    const envoyer = vi.fn<typeof fetch>(async () => Response.json({ success: true }));
    expect(await envoyerInscription(SAISIE, envoyer)).toBe('envoyee');
    expect(envoyer).toHaveBeenCalledTimes(1);
    const [adresse, options] = envoyer.mock.calls[0] ?? [];
    expect(adresse).toBe(`${SITE.inscription.formulaireUrl}?isAjax=1`);
    expect(adresse).toBe(adresseEnvoi());
    expect(options).toMatchObject({ method: 'POST', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect([...(options?.body as FormData).entries()]).toEqual(champsEnvoyes(SAISIE));
  });

  it('réponses de Brevo : adresse refusée, autre refus, réponse illisible, panne réseau', async () => {
    const reponse = (corps: BodyInit, statut = 200) => vi.fn<typeof fetch>(async () => new Response(corps, { status: statut }));
    expect(await envoyerInscription(SAISIE, reponse(JSON.stringify({ success: false, errors: { EMAIL: 'invalide' } }), 400))).toBe(
      'adresse-refusee',
    );
    expect(await envoyerInscription(SAISIE, reponse(JSON.stringify({ success: false })))).toBe('echec');
    expect(await envoyerInscription(SAISIE, reponse('<html>erreur</html>', 500))).toBe('echec');
    const panne = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await envoyerInscription(SAISIE, panne)).toBe('echec');
  });

  it('seul autre site permis par la politique de sécurité : l’origine du formulaire', () => {
    expect(origineInscription()).toBe('https://c2547e2f.sibforms.com');
    expect(origineInscription('')).toBeNull();
  });
});
