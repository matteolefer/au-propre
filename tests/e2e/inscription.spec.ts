/**
 * Inscription facultative par e-mail (SPEC §4.5) : un seul champ, puis un bouton
 * par choix (« Rappel et nouveautés », « Rappel seul ») ; le clic vaut consentement.
 * Encart mis en évidence juste après le résumé du rapport, bandeau avec le même
 * formulaire une fois par visite, version de la page des règles. Rien ne part vers
 * un autre site avant le clic sur un choix.
 * Brevo est simulé : aucun test n'envoie de vraie inscription.
 */
import { expect, test, type Locator, type Page, type Request } from '@playwright/test';
import { inscriptionActive, SITE } from '../../src/content/site.ts';
import { allerAuRapport, cheminFixture, confirmerDecoupage, lireJusquAuDecoupage, remplirParametres } from './outils.ts';

test.skip(!inscriptionActive(), 'Adresse du formulaire non renseignée');

const ADRESSE_ENVOI = `${SITE.inscription.formulaireUrl}?isAjax=1`;
const ORIGINE_BREVO = new URL(SITE.inscription.formulaireUrl || 'https://exemple.invalid').origin;
const QUESTION = 'Voulez-vous un rappel avant la clôture du 3\u00A0décembre\u202F?';
const CONFIRMATION = 'C’est noté\u202F! Un e-mail de confirmation vient de vous être envoyé.';
const PAS_DE_SPAM =
  'Pas de spam\u00A0: le rappel le 1er\u00A0décembre, puis un e-mail seulement à la sortie d’un nouvel outil d’Au propre, gratuit ou payant, comme la préparation à l’oral. Désinscription en un clic.';
const ERREUR_ADRESSE = 'Saisissez une adresse e-mail complète, avec un @ suivi du nom de domaine.';
const { listes } = SITE.inscription;

/** Juste avant et juste à l'heure de l'envoi du rappel (SESSION.rappel : 1er décembre 2026, 18 h à Paris). */
const AVANT_ENVOI = new Date('2026-12-01T16:59:00Z');
const ENVOI = new Date('2026-12-01T17:00:00Z');

function bandeau(page: Page) {
  return page.getByRole('region', { name: QUESTION });
}

function adresse(zone: Locator) {
  return zone.getByLabel('Votre adresse e-mail');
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

/** Le seul envoi enregistré. */
function seulEnvoi(envois: readonly Request[]): Request {
  expect(envois).toHaveLength(1);
  const [envoi] = envois;
  if (!envoi) throw new Error('aucun envoi');
  return envoi;
}

test('bandeau après le premier rapport : la question, le formulaire, trois boutons de même style', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  const panneau = bandeau(page);
  await expect(panneau).toBeVisible();
  await expect(adresse(panneau)).toBeVisible();
  // La version courte de « Pas de spam », visible sans faire défiler le bandeau.
  await expect(panneau.getByText('Pas de spam\u00A0: un e-mail par nouvel outil, gratuit ou payant. Désinscription en un clic.')).toBeInViewport({ ratio: 1 });
  await expect(panneau.getByRole('checkbox')).toHaveCount(0);
  // Accepter, ne prendre que le rappel ou refuser : trois vrais boutons, même style, même hauteur.
  const boutons = panneau.getByRole('button');
  await expect(boutons).toHaveText(['Rappel et nouveautés', 'Rappel seul', 'Non merci']);
  const classes = await boutons.evaluateAll((liste) => liste.map((b) => b.className));
  expect(new Set(classes)).toEqual(new Set(['v-bouton v-bouton--secondaire']));
  const hauteurs = await boutons.evaluateAll((liste) => liste.map((b) => Math.round(b.getBoundingClientRect().height)));
  expect(new Set(hauteurs).size).toBe(1);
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

test('bandeau : Échap le ferme, mais pas pendant la saisie d’une adresse', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await adresse(bandeau(page)).fill('prenom');
  await page.keyboard.press('Escape');
  await expect(bandeau(page)).toBeVisible();
  await page.getByRole('heading', { name: 'Rapport de vérification' }).focus();
  await page.keyboard.press('Escape');
  await expect(bandeau(page)).toHaveCount(0);
});

test('bandeau : au plus 40 % de la hauteur visible, clavier ouvert compris', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  const panneau = bandeau(page);
  await expect(panneau).toBeVisible();
  const mesurer = () =>
    panneau.evaluate((element) => {
      const boite = element.getBoundingClientRect();
      const visible = window.visualViewport?.height ?? window.innerHeight;
      return { hauteur: boite.height, bas: boite.bottom, visible };
    });
  const avant = await mesurer();
  expect(avant.hauteur).toBeLessThanOrEqual(0.4 * avant.visible + 1);

  // Le clavier ouvert réduit la partie visible de l'écran : environ la moitié sur un téléphone.
  const ecran = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.setViewportSize({ width: ecran.width, height: Math.round(ecran.height * 0.5) });
  await adresse(panneau).focus();
  await expect.poll(async () => (await mesurer()).visible).toBe(Math.round(ecran.height * 0.5));
  const clavier = await mesurer();
  expect(clavier.hauteur).toBeLessThanOrEqual(0.4 * clavier.visible + 1);
  expect(clavier.bas).toBeCloseTo(clavier.visible, 0);
  // Pendant la saisie, le champ et le premier choix restent visibles ; le reste s'atteint en faisant défiler le bandeau.
  await expect(adresse(panneau)).toBeInViewport();
  await expect(panneau.getByRole('button', { name: 'Rappel et nouveautés' })).toBeInViewport();
  await panneau.getByRole('link', { name: 'Politique de confidentialité' }).scrollIntoViewIfNeeded();
  await expect(panneau.getByRole('link', { name: 'Politique de confidentialité' })).toBeInViewport();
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
  // Puis le lien vers le questionnaire sur l'oral (tests/e2e/questionnaire.spec.ts).
  expect(blocs[resume + 2]).toContain('v-questionnaire');
  expect(blocs[resume + 3]).toContain('v-groupe');
  expect(blocs.at(-2)).toContain('v-checklist');
  expect(blocs.at(-1)).toContain('v-inscription--bas');

  const haut = page.locator('.v-inscription--haut');
  await expect(haut.getByRole('heading', { name: 'Recevez un rappel avant la clôture' })).toBeVisible();
  await expect(haut).toContainText('Le dépôt dans Cyclades ferme le jeudi 3\u00A0décembre 2026 à 23\u00A0h\u00A059.');
  await expect(haut).toContainText('Votre e-mail n’est jamais lié à votre dossier.');
  await expect(haut).toHaveCSS('border-left-color', 'rgb(30, 74, 154)');
  for (const encart of [haut, page.locator('.v-inscription--bas')]) {
    // Un seul champ, deux choix de même style, rien de coché ni de choisi d'avance.
    await expect(encart.getByRole('textbox')).toHaveCount(1);
    await expect(encart.getByRole('checkbox')).toHaveCount(0);
    await expect(encart.getByRole('button')).toHaveText(['Rappel et nouveautés', 'Rappel seul']);
    await expect(encart).toContainText(PAS_DE_SPAM);
    await expect(encart.getByRole('link', { name: 'Politique de confidentialité' })).toHaveAttribute('href', '/confidentialite/#inscription');
  }
});

test('aucune requête vers un autre site avant le choix ; « Rappel seul » depuis le bandeau n’inscrit qu’au rappel', async ({ page }) => {
  const requetes: Request[] = [];
  page.on('request', (requete) => requetes.push(requete));
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });

  const panneau = bandeau(page);
  await adresse(panneau).fill('prenom.nom@exemple.fr');
  // La touche Entrée ne choisit pas à la place de la personne : elle amène sur le premier choix.
  await adresse(panneau).press('Enter');
  await expect(panneau.getByRole('button', { name: 'Rappel et nouveautés' })).toBeFocused();
  expect(ailleurs(page, requetes)).toEqual([]);
  expect(envois).toEqual([]);

  await panneau.getByRole('button', { name: 'Rappel seul' }).click();
  // Confirmation sur place, dans le bandeau, qui propose maintenant de se fermer.
  await expect(panneau.getByRole('status')).toHaveText(CONFIRMATION);
  await expect(panneau.getByRole('status')).toBeFocused();
  await expect(panneau.getByRole('button')).toHaveText(['Fermer']);
  // Les deux encarts montrent aussi la confirmation.
  for (const encart of ['.v-inscription--haut', '.v-inscription--bas']) {
    await expect(page.locator(encart).getByRole('status')).toHaveText(CONFIRMATION);
  }
  await expect(page.locator('.v-inscription form, .v-panneau-rappel form')).toHaveCount(0);

  const envoi = seulEnvoi(envois);
  expect(envoi.method()).toBe('POST');
  expect(envoi.url()).toBe(ADRESSE_ENVOI);
  const entetes = await envoi.allHeaders();
  expect(entetes['referer']).toBeUndefined();
  expect(entetes['cookie']).toBeUndefined();
  expect(champsEnvoyes(envoi)).toEqual([
    ['EMAIL', 'prenom.nom@exemple.fr'],
    ['lists_27[]', listes.rappel],
    ['email_address_check', ''],
    ['locale', 'fr'],
  ]);
  // Rien du dossier : ni fichier, ni nom de fichier, ni rapport.
  expect(envoi.postData()).not.toMatch(/filename=|\.pdf|%PDF|R0\d|OPT_IN/);
  expect(ailleurs(page, requetes)).toEqual([ADRESSE_ENVOI]);

  await panneau.getByRole('button', { name: 'Fermer' }).click();
  await expect(panneau).toHaveCount(0);
});

test('« Rappel et nouveautés » : les deux listes ; inscrit depuis un encart, le bandeau se ferme', async ({ page }) => {
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(bandeau(page)).toBeVisible();
  const haut = page.locator('.v-inscription--haut');
  await adresse(haut).fill('prenom.nom@exemple.fr');
  await haut.getByRole('button', { name: 'Rappel et nouveautés' }).click();
  await expect(haut.getByRole('status')).toHaveText(CONFIRMATION);
  await expect(haut.getByRole('status')).toBeFocused();
  await expect(bandeau(page)).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('padding-bottom', '0px');
  expect(champsEnvoyes(seulEnvoi(envois))).toEqual([
    ['EMAIL', 'prenom.nom@exemple.fr'],
    ['lists_27[]', listes.rappel],
    ['lists_27[]', listes.nouveautes],
    ['email_address_check', ''],
    ['locale', 'fr'],
  ]);
});

test('adresse incomplète : message sous le champ, focus dessus, rien n’est envoyé', async ({ page }) => {
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await bandeau(page).getByRole('button', { name: 'Non merci' }).click();
  const bas = page.locator('.v-inscription--bas');
  await adresse(bas).fill('prenom.nom@exemple');
  await bas.getByRole('button', { name: 'Rappel et nouveautés' }).click();
  await expect(bas.getByText(ERREUR_ADRESSE)).toBeVisible();
  await expect(adresse(bas)).toBeFocused();
  await expect(adresse(bas)).toHaveAttribute('aria-invalid', 'true');
  // Entrée sur une adresse incomplète : le même message, toujours rien d'envoyé.
  await adresse(bas).press('Enter');
  await expect(adresse(bas)).toBeFocused();
  expect(envois).toEqual([]);
});

test('refus ou panne de Brevo : message clair, l’adresse reste saisie', async ({ page }) => {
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
  await adresse(haut).fill('prenom.nom@exemple.fr');
  await haut.getByRole('button', { name: 'Rappel et nouveautés' }).click();
  await expect(haut.getByText('Cette adresse e-mail ne semble pas valide. Vérifiez-la et réessayez.')).toBeVisible();
  await expect(adresse(haut)).toHaveValue('prenom.nom@exemple.fr');

  await page.unrouteAll();
  await page.route(
    (url) => url.origin === ORIGINE_BREVO,
    (route) => route.abort(),
  );
  await haut.getByRole('button', { name: 'Rappel seul' }).click();
  await expect(haut.getByRole('alert')).toHaveText('L’inscription n’a pas pu être enregistrée. Réessayez dans quelques instants.');
  await expect(adresse(haut)).toHaveValue('prenom.nom@exemple.fr');
});

test('après l’envoi du rappel : pas de bandeau, un seul choix, les nouveautés', async ({ page }) => {
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(ENVOI);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(page.locator('.v-inscription--haut')).toBeVisible();
  await expect(bandeau(page)).toHaveCount(0);
  for (const encart of [page.locator('.v-inscription--haut'), page.locator('.v-inscription--bas')]) {
    await expect(encart.getByRole('heading', { name: 'Recevez les nouveautés d’Au propre' })).toBeVisible();
    await expect(encart).not.toContainText(/rappel|clôture/);
    await expect(encart.getByRole('button')).toHaveText(['Recevoir les nouveautés']);
    await expect(encart).toContainText('Pas de spam\u00A0: un e-mail seulement à la sortie d’un nouvel outil d’Au propre, gratuit ou payant.');
  }
  // Un seul choix : Entrée l'envoie sans ambiguïté.
  const haut = page.locator('.v-inscription--haut');
  await adresse(haut).fill('prenom.nom@exemple.fr');
  await adresse(haut).press('Enter');
  await expect(haut.getByRole('status')).toHaveText(CONFIRMATION);
  expect(champsEnvoyes(seulEnvoi(envois)).filter(([nom]) => nom === 'lists_27[]')).toEqual([['lists_27[]', listes.nouveautes]]);
});

test('page des règles : même formulaire, rien ne part avant le choix, confirmation sur place', async ({ page }) => {
  const requetes: Request[] = [];
  page.on('request', (requete) => requetes.push(requete));
  // La balise de statistiques est servie vide : seule autre requête permise avant le choix.
  await page.route(SITE.statistiques.script, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  const envois = await simulerBrevo(page);
  await page.clock.setFixedTime(AVANT_ENVOI);
  await page.goto('/regles/');
  const encart = page.getByRole('complementary', { name: 'Inscription par e-mail' });
  await expect(encart.getByText('Recevez un rappel avant la clôture')).toBeVisible();
  await expect(encart.getByText('Le dépôt dans Cyclades ferme le jeudi 3\u00A0décembre 2026 à 23\u00A0h\u00A059.')).toBeVisible();
  await expect(encart.getByText('Recevez les nouveautés d’Au propre')).toBeHidden();
  await expect(encart.getByRole('textbox')).toHaveCount(1);
  await expect(encart.getByRole('checkbox')).toHaveCount(0);
  await expect(encart.getByRole('button')).toHaveText(['Rappel et nouveautés', 'Rappel seul']);
  await expect(encart.getByText(PAS_DE_SPAM)).toBeVisible();
  await expect(encart.getByRole('link', { name: 'Politique de confidentialité' })).toHaveAttribute('href', '/confidentialite/#inscription');

  // Adresse incomplète : message, rien n'est envoyé.
  await encart.getByRole('button', { name: 'Rappel et nouveautés' }).click();
  await expect(encart.getByText(ERREUR_ADRESSE)).toBeVisible();
  await expect(adresse(encart)).toBeFocused();

  // Entrée : amène sur le premier choix, sans rien envoyer.
  await adresse(encart).fill('prenom.nom@exemple.fr');
  await adresse(encart).press('Enter');
  await expect(encart.getByRole('button', { name: 'Rappel et nouveautés' })).toBeFocused();
  await expect(encart.getByText(ERREUR_ADRESSE)).toBeHidden();
  expect(ailleurs(page, requetes).filter((url) => url !== SITE.statistiques.script)).toEqual([]);
  expect(envois).toEqual([]);

  await encart.getByRole('button', { name: 'Rappel et nouveautés' }).click();
  await expect(encart.getByRole('status').filter({ hasText: 'C’est noté' })).toHaveText(CONFIRMATION);
  await expect(encart.getByRole('status').filter({ hasText: 'C’est noté' })).toBeFocused();
  await expect(encart.locator('form')).toBeHidden();
  const envoi = seulEnvoi(envois);
  expect(envoi.url()).toBe(ADRESSE_ENVOI);
  expect((await envoi.allHeaders())['referer']).toBeUndefined();
  expect(champsEnvoyes(envoi)).toEqual([
    ['EMAIL', 'prenom.nom@exemple.fr'],
    ['lists_27[]', listes.rappel],
    ['lists_27[]', listes.nouveautes],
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
  await expect(encart.getByText('Recevez un rappel avant la clôture')).toBeHidden();
  await expect(encart.getByRole('button')).toHaveText(['Recevoir les nouveautés']);
  await expect(encart.getByText(/rappel|1er/).filter({ visible: true })).toHaveCount(0);

  await adresse(encart).fill('prenom.nom@exemple.fr');
  await encart.getByRole('button', { name: 'Recevoir les nouveautés' }).click();
  await expect(encart.getByRole('status').filter({ hasText: 'C’est noté' })).toHaveText(CONFIRMATION);
  expect(champsEnvoyes(seulEnvoi(envois)).filter(([nom]) => nom === 'lists_27[]')).toEqual([['lists_27[]', listes.nouveautes]]);
});
