/**
 * Inscription facultative par e-mail (SPEC §4.5) : encart mis en évidence juste
 * après le résumé du rapport, bandeau de rappel une fois par visite, formulaire
 * natif. Rien ne part vers un autre site avant le clic sur « M’inscrire ».
 * Brevo est simulé : aucun test n'envoie de vraie inscription.
 */
import { expect, test, type Page, type Request } from '@playwright/test';
import { inscriptionActive, SITE } from '../../src/content/site.ts';
import { allerAuRapport, cheminFixture, confirmerDecoupage, lireJusquAuDecoupage, remplirParametres } from './outils.ts';

test.skip(!inscriptionActive(), 'Adresse du formulaire non renseignée');

const ADRESSE_ENVOI = `${SITE.inscription.formulaireUrl}?isAjax=1`;
const ORIGINE_BREVO = new URL(SITE.inscription.formulaireUrl || 'https://exemple.invalid').origin;
const QUESTION = 'Voulez-vous un rappel avant la clôture du 3 décembre ?';
const CONFIRMATION =
  'Merci ! Un e-mail de confirmation vient de vous être envoyé : cliquez sur le lien qu’il contient pour valider votre inscription.';
const RAPPEL = 'Un rappel avant la clôture du 3 décembre';
const NOUVEAUTES = /^Les nouveautés d’Au propre/;
const CONSENTEMENT = /^J’accepte de recevoir les e-mails d’Au propre/;

/** Juste avant et juste à l'heure de l'envoi du rappel (SESSION.rappel : 1er décembre 2026, 18 h à Paris). */
const AVANT_ENVOI = new Date('2026-12-01T16:59:00Z');
const ENVOI = new Date('2026-12-01T17:00:00Z');

function bandeau(page: Page) {
  return page.getByRole('region', { name: QUESTION });
}

/** Brevo simulé : enregistre chaque envoi et répond comme le vrai service (JSON, CORS). */
async function simulerBrevo(page: Page, reponse: object | 'panne' = { success: true }): Promise<Request[]> {
  const envois: Request[] = [];
  await page.route(
    (url) => url.origin === ORIGINE_BREVO,
    async (route) => {
      envois.push(route.request());
      if (reponse === 'panne') {
        await route.abort();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify(reponse),
      });
    },
  );
  return envois;
}

/** Requêtes vers un autre site que celui de la page (adresses blob: et data: exclues). */
function ailleurs(page: Page, requetes: readonly Request[]): string[] {
  const origine = new URL(page.url()).origin;
  return requetes.map((r) => r.url()).filter((url) => !/^(blob|data):/.test(url) && new URL(url).origin !== origine);
}

/** Champs d'un corps multipart/form-data, dans l'ordre. */
function champsEnvoyes(requete: Request): [string, string][] {
  const corps = requete.postData() ?? '';
  return [...corps.matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)\r\n/g)].map((m) => [m[1] ?? '', m[2] ?? '']);
}

test('bandeau après le premier rapport : non modal, « Non merci » le ferme, rien n’est stocké', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  const panneau = bandeau(page);
  await expect(panneau).toBeVisible();
  // Deux boutons de même importance (même style).
  await expect(panneau.getByRole('button')).toHaveText(['Oui, me le rappeler', 'Non merci']);
  const classes = await panneau.getByRole('button').evaluateAll((boutons) => boutons.map((b) => b.className));
  expect(new Set(classes)).toEqual(new Set(['v-bouton v-bouton--secondaire']));
  // Non modal : le focus reste sur le titre du rapport, une marge réserve sa place en bas de la page.
  await expect(page.getByRole('heading', { name: 'Rapport de vérification' })).toBeFocused();
  const hauteur = (await panneau.boundingBox())?.height ?? 0;
  expect(parseFloat(await page.locator('body').evaluate((body) => getComputedStyle(body).paddingBottom))).toBeCloseTo(hauteur, 0);
  // Pas imprimé.
  await page.emulateMedia({ media: 'print' });
  await expect(panneau).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  await panneau.getByRole('button', { name: 'Non merci' }).click();
  await expect(panneau).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('padding-bottom', '0px');
  // Le rapport complet reste affiché, sans e-mail.
  await expect(page.getByRole('heading', { name: 'À vérifier vous-même' })).toBeVisible();
});

test('bandeau : la touche Échap le ferme', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(bandeau(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bandeau(page)).toHaveCount(0);
});

test('bandeau : une fois par visite, de retour après un rechargement, sans rien stocker', async ({ page, context }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(bandeau(page)).toBeVisible();

  // Deuxième rapport de la même visite, sans avoir fermé le bandeau : il ne revient pas.
  await page.getByRole('button', { name: 'Modifier le découpage' }).click();
  await confirmerDecoupage(page);
  await expect(page.locator('.v-inscription--haut')).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0);

  // Ni avec un autre fichier.
  await page.getByRole('button', { name: 'Vérifier un autre fichier' }).click();
  await remplirParametres(page, { fichier: cheminFixture('02_partie1_3pages.pdf') });
  await lireJusquAuDecoupage(page);
  await confirmerDecoupage(page);
  await expect(page.locator('.v-inscription--haut')).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0);

  // Rien dans le navigateur.
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
  expect(await context.cookies()).toEqual([]);

  // Nouvelle visite : la page est rechargée, le bandeau est de nouveau proposé.
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(bandeau(page)).toBeVisible();
});

test('« Oui, me le rappeler » : bandeau fermé, rappel coché dans l’encart du haut, focus sur l’adresse', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await bandeau(page).getByRole('button', { name: 'Oui, me le rappeler' }).click();
  await expect(bandeau(page)).toHaveCount(0);
  const haut = page.locator('.v-inscription--haut');
  await expect(haut.getByLabel('Votre adresse e-mail')).toBeFocused();
  await expect(haut.getByRole('checkbox', { name: RAPPEL })).toBeChecked();
  await expect(haut.getByRole('checkbox', { name: NOUVEAUTES })).not.toBeChecked();
  // Le consentement n'est jamais coché d'avance.
  await expect(haut.getByRole('checkbox', { name: CONSENTEMENT })).not.toBeChecked();
  await expect(page.locator('.v-inscription--bas').getByRole('checkbox', { name: RAPPEL })).not.toBeChecked();
});

test('encart mis en évidence juste après le résumé, l’autre encart à la fin du rapport', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  const blocs = await page.locator('.v-rapport > *').evaluateAll((elements) =>
    elements
      .filter((element) => {
        const style = getComputedStyle(element);
        return style.display !== 'none' && style.position !== 'fixed';
      })
      .map((element) => element.className),
  );
  const resume = blocs.findIndex((classe) => classe.includes('v-resume'));
  expect(blocs[resume + 1]).toContain('v-inscription--haut');
  expect(blocs[resume + 2]).toContain('v-groupe');
  expect(blocs.at(-2)).toContain('v-checklist');
  expect(blocs.at(-1)).toContain('v-inscription--bas');

  const haut = page.locator('.v-inscription--haut');
  await expect(haut.getByRole('heading', { name: 'Recevez un rappel avant la clôture' })).toBeVisible();
  await expect(haut).toContainText('Le dépôt dans Cyclades ferme le jeudi 3 décembre 2026 à 23 h 59.');
  await expect(haut).toContainText('Votre e-mail n’est jamais lié à votre dossier.');
  await expect(haut).toHaveCSS('border-left-color', 'rgb(30, 74, 154)');
  // Rien de coché d'avance.
  for (const encart of [haut, page.locator('.v-inscription--bas')]) {
    await expect(encart.getByRole('checkbox', { checked: true })).toHaveCount(0);
  }
});

test('aucune requête vers un autre site avant « M’inscrire » ; ensuite, seuls les champs du formulaire partent', async ({
  page,
}) => {
  const requetes: Request[] = [];
  page.on('request', (requete) => requetes.push(requete));
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await bandeau(page).getByRole('button', { name: 'Oui, me le rappeler' }).click();

  const haut = page.locator('.v-inscription--haut');
  await haut.getByLabel('Votre adresse e-mail').fill('prenom.nom@exemple.fr');
  await haut.getByRole('checkbox', { name: CONSENTEMENT }).check();
  expect(ailleurs(page, requetes)).toEqual([]);
  expect(envois).toEqual([]);

  await haut.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(haut.getByRole('status')).toHaveText(CONFIRMATION);
  await expect(haut.getByRole('status')).toBeFocused();
  // Les deux encarts montrent la confirmation.
  await expect(page.locator('.v-inscription--bas').getByRole('status')).toHaveText(CONFIRMATION);
  await expect(page.locator('.v-inscription form')).toHaveCount(0);

  expect(envois).toHaveLength(1);
  const [envoi] = envois;
  if (!envoi) throw new Error('aucun envoi');
  expect(envoi.method()).toBe('POST');
  expect(envoi.url()).toBe(ADRESSE_ENVOI);
  const entetes = await envoi.allHeaders();
  expect(entetes['referer']).toBeUndefined();
  expect(entetes['cookie']).toBeUndefined();
  expect(champsEnvoyes(envoi)).toEqual([
    ['EMAIL', 'prenom.nom@exemple.fr'],
    ['lists_27[]', SITE.inscription.listes.rappel],
    ['OPT_IN', '1'],
    ['email_address_check', ''],
    ['locale', 'fr'],
  ]);
  // Rien du dossier : ni fichier, ni nom de fichier, ni rapport.
  expect(envoi.postData()).not.toMatch(/filename=|\.pdf|%PDF|R0\d/);
  expect(ailleurs(page, requetes)).toEqual([ADRESSE_ENVOI]);
});

test('saisie incomplète : message sous le champ, focus dessus, rien n’est envoyé', async ({ page }) => {
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await bandeau(page).getByRole('button', { name: 'Non merci' }).click();
  const bas = page.locator('.v-inscription--bas');
  const email = bas.getByLabel('Votre adresse e-mail');

  await email.fill('prenom.nom@exemple');
  await bas.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(bas.getByText('Saisissez une adresse e-mail complète, avec un @ suivi du nom de domaine.')).toBeVisible();
  await expect(bas.getByText('Cochez au moins une case.')).toBeVisible();
  await expect(bas.getByText('Cochez cette case pour vous inscrire.')).toBeVisible();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');

  await email.fill('prenom.nom@exemple.fr');
  await bas.getByRole('checkbox', { name: NOUVEAUTES }).check();
  await bas.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(bas.getByText('Cochez cette case pour vous inscrire.')).toBeVisible();
  await expect(bas.getByRole('checkbox', { name: CONSENTEMENT })).toBeFocused();
  await expect(bas.getByText('Cochez au moins une case.')).toHaveCount(0);
  expect(envois).toEqual([]);
});

test('refus ou panne de Brevo : message clair, le formulaire reste rempli', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await page.route(
    (url) => url.origin === ORIGINE_BREVO,
    (route) =>
      route.fulfill({
        status: 400,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ success: false, errors: { EMAIL: 'invalide' } }),
      }),
  );
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await bandeau(page).getByRole('button', { name: 'Non merci' }).click();
  const haut = page.locator('.v-inscription--haut');
  await haut.getByLabel('Votre adresse e-mail').fill('prenom.nom@exemple.fr');
  await haut.getByRole('checkbox', { name: RAPPEL }).check();
  await haut.getByRole('checkbox', { name: CONSENTEMENT }).check();
  await haut.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(haut.getByText('Cette adresse e-mail ne semble pas valide. Vérifiez-la et réessayez.')).toBeVisible();
  await expect(haut.getByLabel('Votre adresse e-mail')).toHaveValue('prenom.nom@exemple.fr');

  await page.unrouteAll();
  await page.route(
    (url) => url.origin === ORIGINE_BREVO,
    (route) => route.abort(),
  );
  await haut.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(haut.getByRole('alert')).toHaveText('L’inscription n’a pas pu être enregistrée. Réessayez dans quelques instants.');
  await expect(haut.getByRole('checkbox', { name: CONSENTEMENT })).toBeChecked();
});

test('après l’envoi du rappel : pas de bandeau, seulement les nouveautés', async ({ page }) => {
  await page.clock.setFixedTime(ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(page.locator('.v-inscription--haut')).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0);
  for (const encart of [page.locator('.v-inscription--haut'), page.locator('.v-inscription--bas')]) {
    await expect(encart.getByRole('heading', { name: 'Recevez les nouveautés d’Au propre' })).toBeVisible();
    await expect(encart).not.toContainText(/rappel|clôture/);
    await expect(encart.getByRole('checkbox')).toHaveCount(2);
    await expect(encart.getByRole('checkbox', { name: NOUVEAUTES })).toBeVisible();
  }
});

test('page des règles : même formulaire, rien ne part avant « M’inscrire », confirmation sur place', async ({ page }) => {
  const requetes: Request[] = [];
  page.on('request', (requete) => requetes.push(requete));
  // La balise de statistiques est servie vide : seule autre requête permise avant le clic.
  await page.route(SITE.statistiques.script, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await page.goto('/regles/');
  const encart = page.getByRole('complementary', { name: 'Inscription par e-mail' });
  await expect(encart.getByText('Recevez un rappel avant la clôture')).toBeVisible();
  await expect(encart.getByText('Le dépôt dans Cyclades ferme le jeudi 3 décembre 2026 à 23 h 59.')).toBeVisible();
  await expect(encart.getByText('Recevez les nouveautés d’Au propre')).toBeHidden();
  await expect(encart.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await expect(encart.getByRole('link', { name: 'Politique de confidentialité' })).toHaveAttribute('href', '/confidentialite/#inscription');

  // Saisie incomplète : message, rien n'est envoyé.
  await encart.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(encart.getByText('Saisissez une adresse e-mail complète, avec un @ suivi du nom de domaine.')).toBeVisible();
  await expect(encart.getByLabel('Votre adresse e-mail')).toBeFocused();

  await encart.getByLabel('Votre adresse e-mail').fill('prenom.nom@exemple.fr');
  await encart.getByRole('checkbox', { name: RAPPEL }).check();
  await encart.getByRole('checkbox', { name: NOUVEAUTES }).check();
  await encart.getByRole('checkbox', { name: CONSENTEMENT }).check();
  expect(ailleurs(page, requetes).filter((url) => url !== SITE.statistiques.script)).toEqual([]);
  expect(envois).toEqual([]);

  await encart.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(encart.getByRole('status')).toHaveText(CONFIRMATION);
  await expect(encart.getByRole('status')).toBeFocused();
  await expect(encart.locator('form')).toBeHidden();
  expect(envois).toHaveLength(1);
  const [envoi] = envois;
  if (!envoi) throw new Error('aucun envoi');
  expect(envoi.url()).toBe(ADRESSE_ENVOI);
  expect((await envoi.allHeaders())['referer']).toBeUndefined();
  expect(champsEnvoyes(envoi)).toEqual([
    ['EMAIL', 'prenom.nom@exemple.fr'],
    ['lists_27[]', SITE.inscription.listes.rappel],
    ['lists_27[]', SITE.inscription.listes.nouveautes],
    ['OPT_IN', '1'],
    ['email_address_check', ''],
    ['locale', 'fr'],
  ]);
});

test('page des règles après l’envoi du rappel : le script ne propose plus que les nouveautés', async ({ page }) => {
  const envois = await simulerBrevo(page);
  // La page est construite avant l'envoi : c'est le script qui change la variante, sans nouveau déploiement.
  await page.clock.setFixedTime(ENVOI);
  await page.goto('/regles/');
  const encart = page.getByRole('complementary', { name: 'Inscription par e-mail' });
  await expect(encart.getByText('Recevez les nouveautés d’Au propre')).toBeVisible();
  await expect(encart.getByText('Dont un guide pour préparer l’oral, envoyé en janvier.')).toBeVisible();
  await expect(encart.getByText('Recevez un rappel avant la clôture')).toBeHidden();
  await expect(encart.getByRole('checkbox', { name: RAPPEL })).toBeHidden();

  await encart.getByLabel('Votre adresse e-mail').fill('prenom.nom@exemple.fr');
  await encart.getByRole('checkbox', { name: NOUVEAUTES }).check();
  await encart.getByRole('checkbox', { name: CONSENTEMENT }).check();
  await encart.getByRole('button', { name: 'M’inscrire' }).click();
  await expect(encart.getByRole('status')).toHaveText(CONFIRMATION);
  const [envoi] = envois;
  if (!envoi) throw new Error('aucun envoi');
  expect(champsEnvoyes(envoi).filter(([nom]) => nom === 'lists_27[]')).toEqual([['lists_27[]', SITE.inscription.listes.nouveautes]]);
});
