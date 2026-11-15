/**
 * Inscription facultative par e-mail : formulaire natif aux mêmes champs que le
 * code d'intégration Brevo, rien de coché d'avance, et un envoi qui ne transmet
 * que l'adresse, les listes, l'accord, le champ piège et la langue.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  adresseEnvoi,
  champsEnvoyes,
  envoyerInscription,
  validerSaisie,
  type Saisie,
} from '../../src/components/inscription/envoi';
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

const SAISIE: Saisie = { email: ' prenom.nom@exemple.fr ', listes: ['rappel', 'nouveautes'], consentement: true };

describe('encart d’inscription', () => {
  const html = rendu(AVANT_ENVOI);

  it('textes : rappel avant la clôture, date tirée de la configuration de la session', () => {
    expect(html).toContain('Recevez un rappel avant la clôture');
    expect(html).toContain(`Le dépôt dans Cyclades ferme le ${SESSION.cloture.date} à ${SESSION.cloture.heure}.`);
    expect(html).toContain('Votre e-mail n’est jamais lié à votre dossier.');
    expect(SESSION.cloture.date).toBe('jeudi 3 décembre 2026');
    expect(SESSION.cloture.dateCourte).toBe('3 décembre');
    expect(new Date(SESSION.cloture.iso).toISOString()).toBe('2026-12-03T22:59:00.000Z');
  });

  it('formulaire natif envoyé à l’adresse du code d’intégration, sans iframe, script ni style de Brevo', () => {
    const formulaires = balises(html, 'form');
    expect(formulaires).toHaveLength(1);
    expect(formulaires[0]).toContain(` action="${SITE.inscription.formulaireUrl}" method="post"`);
    // Messages du site plutôt que les bulles du navigateur (React écrit l'attribut « noValidate »).
    expect(formulaires[0]).toMatch(/ novalidate=""/i);
    expect(html).not.toMatch(/<iframe|<script|<link|<style|sibforms\.com\/forms|nouvel onglet/);
  });

  it('mêmes noms de champs que le code d’intégration, rappel en premier', () => {
    const champs = balises(html, 'input').map((balise) => {
      const attribut = (nom: string) => balise.match(new RegExp(` ${nom}="([^"]*)"`))?.[1] ?? null;
      return { type: attribut('type'), name: attribut('name'), value: attribut('value') };
    });
    expect(champs).toEqual([
      { type: 'email', name: 'EMAIL', value: '' },
      { type: 'checkbox', name: 'lists_27[]', value: '4' },
      { type: 'checkbox', name: 'lists_27[]', value: '5' },
      { type: 'checkbox', name: 'OPT_IN', value: '1' },
      { type: 'text', name: 'email_address_check', value: '' },
      { type: 'hidden', name: 'locale', value: 'fr' },
    ]);
    expect(html).toContain('Un rappel avant la clôture du 3 décembre');
    expect(html).toContain('Les nouveautés d’Au propre, dont un guide pour préparer l’oral, envoyé en janvier');
  });

  it('aucune case cochée d’avance, consentement compris', () => {
    for (const balise of balises(html, 'input')) expect(balise).not.toMatch(/ checked/);
  });

  it('champ piège caché aux personnes et aux lecteurs d’écran, hors du parcours au clavier', () => {
    const piege = html.match(/<div class="v-formulaire-inscription__piege" aria-hidden="true">(<input [^>]*>)<\/div>/)?.[1] ?? '';
    expect(piege).toContain('name="email_address_check"');
    expect(piege).toContain('tabindex="-1"');
    expect(piege).toContain('value=""');
  });

  it('bouton « M’inscrire », information sur l’envoi et lien vers la politique de confidentialité', () => {
    expect(html).toContain('<button type="submit" class="v-bouton v-bouton--secondaire">M’inscrire</button>');
    expect(html).toContain('votre adresse et vos choix sont envoyés à Brevo, qui gère nos e-mails. Rien de votre dossier n’est envoyé.');
    expect(html).toContain('href="/confidentialite/#inscription"');
  });

  it('après l’envoi du rappel : seulement les nouveautés, plus de case rappel', () => {
    const apres = rendu(ENVOI);
    expect(apres).toContain('Recevez les nouveautés d’Au propre');
    expect(apres).toContain('Dont un guide pour préparer l’oral, envoyé en janvier.');
    expect(apres).not.toMatch(/rappel|clôture/i);
    expect(balises(apres, 'input').filter((balise) => balise.includes('lists_27[]'))).toHaveLength(1);
    expect(apres).toContain('value="5"');
  });

  it('une fois l’inscription envoyée : la confirmation remplace le formulaire', () => {
    const envoyee = rendu(AVANT_ENVOI, true);
    expect(envoyee).not.toContain('<form');
    expect(envoyee).toContain(INSCRIPTION.formulaire.confirmation);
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
    const { formulaire, panneau } = INSCRIPTION;
    const textes = [
      ...[INSCRIPTION.avantRappel, INSCRIPTION.apresRappel].flatMap((t) => [t.titre, t.texte]),
      formulaire.email,
      formulaire.listes,
      ...Object.values(formulaire.libellesListes),
      formulaire.consentement,
      formulaire.bouton,
      formulaire.envoi,
      formulaire.information('Brevo'),
      ...Object.values(formulaire.erreurs),
      formulaire.adresseRefusee,
      formulaire.echec,
      formulaire.confirmation,
      ...Object.values(panneau),
      INSCRIPTION.independance,
    ];
    expect(textes.flatMap(erreursTypographiques)).toEqual([]);
  });

  it('aucune promesse d’un seul e-mail ni de suppression après l’envoi', () => {
    expect(rendu(AVANT_ENVOI) + rendu(ENVOI)).not.toMatch(/un seul e-mail|suppression|relecture critique/i);
  });
});

describe('bandeau de rappel', () => {
  const html = renderToStaticMarkup(createElement(PanneauRappel, { onOui: () => undefined, onNon: () => undefined }));

  it('question avec la date de clôture, deux boutons de même importance', () => {
    expect(INSCRIPTION.panneau.question).toBe('Voulez-vous un rappel avant la clôture du 3 décembre ?');
    expect(html).toContain(INSCRIPTION.panneau.question);
    expect(balises(html, 'button')).toEqual([
      '<button type="button" class="v-bouton v-bouton--secondaire">',
      '<button type="button" class="v-bouton v-bouton--secondaire">',
    ]);
    expect(html).toContain('>Oui, me le rappeler</button>');
    expect(html).toContain('>Non merci</button>');
  });

  it('non modal : ni dialogue, ni voile, ni focus imposé', () => {
    expect(html).not.toMatch(/role="dialog"|aria-modal|autofocus|<dialog/i);
  });
});

describe('envoi de l’inscription', () => {
  it('saisie à corriger : adresse, au moins une liste, consentement', () => {
    expect(validerSaisie(SAISIE)).toEqual([]);
    expect(validerSaisie({ email: '', listes: [], consentement: false })).toEqual(['email', 'listes', 'consentement']);
    expect(validerSaisie({ ...SAISIE, email: 'prenom.nom@exemple' })).toEqual(['email']);
    expect(validerSaisie({ ...SAISIE, email: 'prenom nom@exemple.fr' })).toEqual(['email']);
    expect(validerSaisie({ ...SAISIE, listes: [] })).toEqual(['listes']);
    expect(validerSaisie({ ...SAISIE, consentement: false })).toEqual(['consentement']);
  });

  it('champs envoyés : ceux du code d’intégration, et rien d’autre', () => {
    expect(champsEnvoyes(SAISIE)).toEqual([
      ['EMAIL', 'prenom.nom@exemple.fr'],
      ['lists_27[]', '4'],
      ['lists_27[]', '5'],
      ['OPT_IN', '1'],
      ['email_address_check', ''],
      ['locale', 'fr'],
    ]);
    expect(champsEnvoyes({ ...SAISIE, listes: ['nouveautes'], piege: 'robot' })).toEqual([
      ['EMAIL', 'prenom.nom@exemple.fr'],
      ['lists_27[]', '5'],
      ['OPT_IN', '1'],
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
