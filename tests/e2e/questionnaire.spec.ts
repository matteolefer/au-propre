/**
 * Questionnaire sur l'oral, hébergé par Tally : page d'entrée non indexée, lien
 * avec la source (?src= → ?source=), sans script tiers ni iframe ; encarts de
 * l'accueil et du rapport ; tout disparaît après la date de fin, sans nouveau
 * déploiement. Le cas « adresse vide » est vérifié par Vitest (tests/content/questionnaire.test.ts).
 */
import { expect, test, type Page } from '@playwright/test';
import { SITE } from '../../src/content/site.ts';
import { allerAuRapport, cheminFixture } from './outils.ts';

const TALLY = SITE.questionnaire.url;
const ENCART = '3 minutes pour nous dire ce qui vous aiderait à l’oral : −15 % au lancement de nos outils payants.';
const FERME = 'Le questionnaire est fermé. Merci à tous !';
/** Juste avant et juste à la fin : 31 janvier 2027, 23 h 59 à Paris. */
const AVANT_FIN = new Date('2027-01-31T23:58:59+01:00');
const FIN = new Date('2027-01-31T23:59:00+01:00');

function bouton(page: Page) {
  return page.getByRole('link', { name: 'Répondre au questionnaire' });
}

test('page : titre, trois puces, bouton vers Tally (source=site), mention, confidentialité', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  await page.goto('/questionnaire/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vos besoins pour l’oral (questionnaire de 3 minutes)');
  await expect(page.locator('.p-questionnaire__puces li')).toHaveText([
    '10 questions, presque tout en clics',
    '−15 % sur votre premier achat au lancement de nos outils payants',
    'Le guide gratuit des questions du jury sur le dossier, dès sa sortie',
  ]);
  await expect(bouton(page)).toHaveAttribute('href', `${TALLY}?source=site`);
  await expect(bouton(page)).toHaveAttribute('rel', 'noreferrer');
  await expect(bouton(page)).not.toHaveAttribute('target', /./);
  await expect(page.getByRole('main')).toContainText('Questionnaire hébergé par Tally. Au propre est indépendant, non affilié au ministère.');
  await expect(page.getByRole('main').getByRole('link', { name: 'Politique de confidentialité' })).toHaveAttribute(
    'href',
    '/confidentialite/#questionnaire',
  );
  await expect(page.getByText(FERME)).toBeHidden();
  // Un lien, rien de plus : ni iframe ni script de Tally.
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('script[src*="tally"]')).toHaveCount(0);
});

test('page : noindex, sans adresse canonique, absente du sitemap', async ({ page, request }) => {
  await page.goto('/questionnaire/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/questionnaire/');
});

test('source : src=fb donne source=fb, src=rapport donne source=rapport', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  for (const src of ['fb', 'rapport', 'groupe-CAPES-2']) {
    await page.goto(`/questionnaire/?src=${src}`);
    await expect(bouton(page)).toHaveAttribute('href', `${TALLY}?source=${src}`);
  }
});

test('source : un src invalide est ignoré (source=site)', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  for (const src of ['fb!', 'a'.repeat(21), 'fb%20fb', '%C3%A9cole', 'fb%26source%3Dx', '']) {
    await page.goto(`/questionnaire/?src=${src}`);
    await expect(bouton(page), src).toHaveAttribute('href', `${TALLY}?source=site`);
  }
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('le bouton mène au questionnaire avec source=site', async ({ page }) => {
    await page.goto('/questionnaire/?src=fb');
    await expect(bouton(page)).toHaveAttribute('href', `${TALLY}?source=site`);
  });
});

test('accueil : encart vers /questionnaire/?src=accueil, entre l’exemple et le chiffre sourcé', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  await page.goto('/');
  const encart = page.getByRole('complementary', { name: 'Questionnaire sur l’oral' });
  await expect(encart).toBeVisible();
  const lien = encart.getByRole('link', { name: ENCART });
  await expect(lien).toHaveAttribute('href', '/questionnaire/?src=accueil');
  const ordre = await page.locator('.accueil > :not(script)').evaluateAll((elements) => elements.map((e) => e.className));
  const position = ordre.findIndex((classe) => classe.includes('accueil-questionnaire'));
  expect(ordre[position - 1]).toContain('accueil-hero');
  expect(ordre[position + 1]).toContain('accueil-chiffre');
  await lien.click();
  await expect(page).toHaveURL(/\/questionnaire\/\?src=accueil$/);
  await expect(bouton(page)).toHaveAttribute('href', `${TALLY}?source=accueil`);
});

test('rapport : encart sous l’inscription du haut, vers /questionnaire/?src=rapport dans un nouvel onglet', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  const encart = page.locator('.v-rapport > .v-questionnaire');
  await expect(encart).toBeVisible();
  const lien = encart.getByRole('link', { name: `${ENCART} (nouvel onglet)` });
  await expect(lien).toHaveAttribute('href', '/questionnaire/?src=rapport');
  await expect(lien).toHaveAttribute('target', '_blank');
  // Le rapport reste dans l'onglet d'origine.
  const [onglet] = await Promise.all([page.context().waitForEvent('page'), lien.click()]);
  await onglet.waitForLoadState();
  expect(new URL(onglet.url()).pathname + new URL(onglet.url()).search).toBe('/questionnaire/?src=rapport');
  await expect(page.locator('.v-rapport')).toBeVisible();
});

test('rapport : l’encart ne s’imprime pas', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.v-questionnaire')).toBeHidden();
});

test('après la date de fin : page fermée, encarts absents, sans nouveau déploiement', async ({ page }) => {
  await page.clock.setFixedTime(FIN);
  await page.goto('/questionnaire/?src=fb');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText(FERME)).toBeVisible();
  await expect(bouton(page)).toBeHidden();
  await expect(page.locator('.p-questionnaire__puces')).toBeHidden();

  await page.goto('/');
  await expect(page.locator('.accueil-questionnaire')).toBeHidden();
  await expect(page.getByRole('link', { name: ENCART })).toBeHidden();
  // Les liens du hero et de la fin de page disparaissent aussi ; la mention des dossiers déposés reste.
  await expect(page.locator('.accueil-hero__infos a')).toBeHidden();
  await expect(page.locator('.accueil-hero__infos')).toContainText('Les dossiers RAEP 2027 sont déposés.');
  await expect(page.locator('.accueil-fin__questionnaire')).toBeHidden();
  await expect(page.locator('#titre-fin')).toHaveText('Les dossiers RAEP 2027 sont déposés');

  await allerAuRapport(page, { fichier: cheminFixture('01_conforme_word.pdf') });
  await expect(page.locator('.v-questionnaire')).toHaveCount(0);
});

test('confidentialité : section « Questionnaire », Tally pour la collecte, Brevo pour l’envoi, durées sourcées', async ({ page }) => {
  await page.goto('/confidentialite/#questionnaire');
  const section = page.locator('#questionnaire').locator('..');
  await expect(page.locator('#questionnaire')).toHaveText('Questionnaire');
  await expect(section).toContainText('est hébergé par Tally');
  await expect(section).toContainText('si vous la donnez, votre adresse e-mail, rattachée à vos réponses.');
  await expect(section).toContainText('vous envoyer le code de réduction et le guide de l’oral.');
  await expect(section).toContainText('Si vous l’avez accepté, vous écrire à la sortie de chaque nouvel outil d’Au propre');
  await expect(section).toContainText('Les deux cases sont distinctes et jamais cochées d’avance.');
  await expect(section).toContainText('Tally, société belge, collecte les réponses pour notre compte.');
  await expect(section.getByRole('link', { name: 'page de Tally sur le RGPD' })).toHaveAttribute('href', SITE.questionnaire.rgpdUrl);
  await expect(section).toContainText('Les e-mails partent de Brevo');
  await expect(section.getByRole('link', { name: 'sa politique de confidentialité' })).toHaveAttribute('href', SITE.inscription.politiqueUrl);
  await expect(section).toContainText('Rien de votre fichier ni de votre rapport n’est transmis à Tally.');
  await expect(section).toContainText('jusqu’à votre désinscription, et au plus 3\u00A0ans après votre dernier contact actif');
  await expect(section).toContainText(
    'Réponses envoyées sans adresse\u00A0: 12\u00A0mois après la clôture du questionnaire, soit jusqu’au 31\u00A0janvier 2028, puis supprimées.',
  );
  await expect(section.getByRole('link', { name: SITE.inscription.conservationSource.libelle })).toHaveAttribute(
    'href',
    SITE.inscription.conservationSource.url,
  );
});

test('accueil : plus de date de dépôt ; fin de page avec la mention des dossiers déposés et le lien accueil-fin', async ({ page }) => {
  await page.clock.setFixedTime(AVANT_FIN);
  await page.goto('/');
  await expect(page.getByRole('main')).not.toContainText(/date limite|le dépôt ferme/i);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Les dossiers RAEP 2027 sont déposés\./);
  const fin = page.locator('#titre-fin').locator('..');
  await expect(fin.getByRole('heading', { level: 2 })).toHaveText('Les dossiers RAEP 2027 sont déposés');
  await expect(fin.getByRole('link', { name: 'Questionnaire sur l’oral (3 minutes)' })).toHaveAttribute(
    'href',
    '/questionnaire/?src=accueil-fin',
  );
  await expect(fin.getByRole('link', { name: 'Vérifier mon dossier' })).toHaveAttribute('href', '/verifier/');
});
