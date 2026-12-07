/**
 * Questionnaire sur l'oral, hébergé par Tally : période d'ouverture, source
 * transmise au champ caché « source », textes et encart du rapport.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  lienQuestionnaire,
  questionnaireOuvert,
  questionnaireRenseigne,
  sourceValide,
} from '../../src/components/questionnaire/lien';
import { EncartQuestionnaire } from '../../src/components/verificateur/EncartQuestionnaire';
import { cheminQuestionnaire, QUESTIONNAIRE } from '../../src/content/questionnaire.fr';
import { PAGES_DU_SITE, SITE } from '../../src/content/site';
import { erreursTypographiques } from '../helpers/typographie';

const URL_TALLY = 'https://tally.so/r/Vp0MQv';
/** Juste avant et juste à la fin : 31 janvier 2027, 23 h 59 à Paris (22 h 59 UTC). */
const AVANT_FIN = new Date('2027-01-31T22:58:59Z');
const FIN = new Date('2027-01-31T22:59:00Z');

describe('configuration (src/content/site.ts)', () => {
  it('adresse Tally, fin le 31 janvier 2027 à 23 h 59, heure de Paris', () => {
    expect(SITE.questionnaire.url).toBe(URL_TALLY);
    expect(SITE.questionnaire.finLe).toBe('2027-01-31T23:59:00+01:00');
    expect(Date.parse(SITE.questionnaire.finLe)).toBe(FIN.getTime());
    expect(SITE.questionnaire.rgpdUrl).toBe('https://tally.so/help/gdpr');
  });

  it('réponses sans e-mail supprimées 12 mois après la clôture : le 31 janvier 2028', () => {
    const fin = new Date(SITE.questionnaire.finLe);
    const suppression = new Date(`${SITE.questionnaire.suppressionSansEmail.iso}T12:00:00Z`);
    expect(suppression.getUTCFullYear()).toBe(fin.getUTCFullYear() + 1);
    expect([suppression.getUTCMonth(), suppression.getUTCDate()]).toEqual([fin.getUTCMonth(), fin.getUTCDate()]);
    expect(SITE.questionnaire.suppressionSansEmail.date).toBe('31\u00A0janvier 2028');
  });

  it('page /questionnaire/ en noindex, donc hors du sitemap', () => {
    expect(PAGES_DU_SITE.questionnaire).toMatchObject({ chemin: '/questionnaire/', indexer: false });
  });
});

describe('période d’ouverture', () => {
  it('ouvert avant la date de fin, fermé à partir d’elle', () => {
    expect(questionnaireOuvert(URL_TALLY, SITE.questionnaire.finLe, AVANT_FIN)).toBe(true);
    expect(questionnaireOuvert(URL_TALLY, SITE.questionnaire.finLe, FIN)).toBe(false);
    expect(questionnaireOuvert(URL_TALLY, SITE.questionnaire.finLe, new Date('2027-06-01T00:00:00Z'))).toBe(false);
  });

  it('fermé si l’adresse est vide ou n’est pas en https, ou si la date est illisible', () => {
    expect(questionnaireRenseigne('')).toBe(false);
    expect(questionnaireOuvert('', SITE.questionnaire.finLe, AVANT_FIN)).toBe(false);
    expect(questionnaireOuvert('http://tally.so/r/Vp0MQv', SITE.questionnaire.finLe, AVANT_FIN)).toBe(false);
    expect(questionnaireOuvert(URL_TALLY, '', AVANT_FIN)).toBe(false);
    expect(questionnaireOuvert(URL_TALLY, 'fin janvier', AVANT_FIN)).toBe(false);
  });
});

describe('source transmise à Tally (?src= → ?source=)', () => {
  it('src=fb donne source=fb ; sans src, source=site', () => {
    expect(lienQuestionnaire(URL_TALLY, 'fb')).toBe(`${URL_TALLY}?source=fb`);
    expect(lienQuestionnaire(URL_TALLY)).toBe(`${URL_TALLY}?source=site`);
    expect(lienQuestionnaire(URL_TALLY, null)).toBe(`${URL_TALLY}?source=site`);
  });

  it('lettres, chiffres et tiret, 20 caractères au plus', () => {
    for (const src of ['rapport', 'accueil', 'groupe-FB-2', 'a'.repeat(20)]) expect(sourceValide(src)).toBe(src);
  });

  it('src invalide ignoré : source=site', () => {
    for (const src of ['', 'a'.repeat(21), 'fb!', 'fb fb', 'fb_1', 'école', 'fb&source=x', '<script>', '../']) {
      expect(sourceValide(src), src).toBe('site');
      expect(lienQuestionnaire(URL_TALLY, src), src).toBe(`${URL_TALLY}?source=site`);
    }
  });
});

describe('textes', () => {
  it('page : trois puces, bouton, mention d’indépendance, message de fermeture', () => {
    expect(PAGES_DU_SITE.questionnaire.titre).toBe('Vos besoins pour l’oral (questionnaire de 3 minutes)');
    expect(QUESTIONNAIRE.puces).toEqual([
      '10 questions, presque tout en clics',
      '−15 % sur votre premier achat au lancement de nos outils payants',
      'Le guide gratuit des questions du jury sur le dossier, dès sa sortie',
    ]);
    expect(QUESTIONNAIRE.bouton).toBe('Répondre au questionnaire');
    expect(QUESTIONNAIRE.mention).toBe('Questionnaire hébergé par Tally. Au propre est indépendant, non affilié au ministère.');
    expect(QUESTIONNAIRE.ferme).toBe('Le questionnaire est fermé. Merci à tous !');
    expect(QUESTIONNAIRE.lienCourt).toBe('Questionnaire sur l’oral (3\u00A0minutes)');
    expect(QUESTIONNAIRE.encart).toBe(
      '3 minutes pour nous dire ce qui vous aiderait à l’oral : −15 % au lancement de nos outils payants.',
    );
  });

  it('typographie française', () => {
    const textes = [
      PAGES_DU_SITE.questionnaire.titre,
      ...QUESTIONNAIRE.puces,
      QUESTIONNAIRE.mention,
      QUESTIONNAIRE.ferme,
      QUESTIONNAIRE.lienCourt,
      QUESTIONNAIRE.encart,
    ];
    expect(erreursTypographiques(textes.join('\n'))).toEqual([]);
  });

  it('liens du site : la page du questionnaire avec leur source', () => {
    expect(cheminQuestionnaire('accueil')).toBe('/questionnaire/?src=accueil');
    expect(cheminQuestionnaire('accueil-hero')).toBe('/questionnaire/?src=accueil-hero');
    expect(cheminQuestionnaire('accueil-fin')).toBe('/questionnaire/?src=accueil-fin');
    expect(cheminQuestionnaire('rapport')).toBe('/questionnaire/?src=rapport');
  });
});

describe('encart du rapport (EncartQuestionnaire)', () => {
  it('ouvert : lien vers /questionnaire/?src=rapport, dans un nouvel onglet annoncé', () => {
    const html = renderToStaticMarkup(createElement(EncartQuestionnaire, { maintenant: AVANT_FIN }));
    expect(html).toContain('href="/questionnaire/?src=rapport"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener"');
    expect(html).toContain(QUESTIONNAIRE.encart);
    expect(html).toContain('(nouvel onglet)');
    expect(html).not.toContain('tally.so');
  });

  it('absent après la date de fin, ou si l’adresse est vide', () => {
    expect(renderToStaticMarkup(createElement(EncartQuestionnaire, { maintenant: FIN }))).toBe('');
    expect(renderToStaticMarkup(createElement(EncartQuestionnaire, { url: '', maintenant: AVANT_FIN }))).toBe('');
  });
});
