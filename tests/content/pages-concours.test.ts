/** Pages par concours (référencement) : chaque point est sourcé, aucune règle n'est inventée. */
import { describe, expect, it } from 'vitest';
import { CONCOURS_CPE } from '../../src/checker/rules/commun';
import { CONCOURS, SOURCE_SECTIONS } from '../../src/content/concours.fr';
import {
  estPageCpe,
  lignesEnBref,
  PAGES_CONCOURS,
  reglesDeLaPage,
  sourcesDeLaPage,
  sourcesDeLaRegle,
  sourcesEnBref,
  type PageConcours,
} from '../../src/content/pages-concours.fr';
import { EXPLICATIONS, GROUPES_REGLES, SOURCES } from '../../src/content/rules.fr';
import { SESSION } from '../../src/content/session';
import { estIndexee, PAGES_DU_SITE } from '../../src/content/site';
import { erreursTypographiques } from '../helpers/typographie';

const SOURCES_CONNUES = new Set([...Object.values(SOURCES), SOURCE_SECTIONS].map((source) => source.url));

function page(chemin: string): PageConcours {
  const infos = PAGES_CONCOURS.find((candidate) => candidate.page.chemin === chemin);
  if (!infos) throw new Error(`Page absente : ${chemin}`);
  return infos;
}

function points(infos: PageConcours) {
  return [...infos.sections.points, infos.erreurs.intro, ...infos.erreurs.points];
}

function textes(infos: PageConcours): string[] {
  return [
    infos.nom,
    infos.lien,
    infos.h1,
    infos.chapo,
    infos.sections.titre,
    infos.sections.intro,
    ...points(infos).map((point) => point.texte),
    ...lignesEnBref(estPageCpe(infos)).flatMap((ligne) => [ligne.regle, ligne.valeur]),
  ];
}

describe('pages par concours', () => {
  it('les 5 adresses demandées, indexées, dans l’ordre du sitemap', () => {
    expect(PAGES_CONCOURS.map((infos) => infos.page.chemin)).toEqual([
      '/capes-interne/',
      '/caplp-interne/',
      '/capet-interne/',
      '/caer/',
      '/cpe-interne/',
    ]);
    const chemins = Object.values(PAGES_DU_SITE).map((infos) => infos.chemin);
    for (const infos of PAGES_CONCOURS) {
      expect(estIndexee(infos.page)).toBe(true);
      expect(chemins).toContain(infos.page.chemin);
    }
  });

  it('chaque concours du vérificateur a sa page, et une seule', () => {
    const couverts = PAGES_CONCOURS.flatMap((infos) => infos.concours);
    expect([...couverts].sort()).toEqual(CONCOURS.map((concours) => concours.id).sort());
  });

  it.each(PAGES_CONCOURS.map((infos) => [infos.page.chemin, infos] as const))('%s : titre long en h1, titre court dans l’onglet', (_chemin, infos) => {
    expect(infos.h1).toBe(`Dossier RAEP ${infos.nom} ${SESSION.annee}\u00A0: les règles de forme à respecter`);
    expect(infos.page.titre).toBe(`Dossier RAEP ${infos.nom} ${SESSION.annee}\u00A0: règles de forme`);
  });

  it.each(PAGES_CONCOURS.map((infos) => [infos.page.chemin, infos] as const))('%s : chaque point cite au moins une source connue, en https', (_chemin, infos) => {
    for (const point of points(infos)) {
      expect(point.sources.length, point.texte).toBeGreaterThan(0);
      for (const source of point.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(SOURCES_CONNUES.has(source.url), `${source.url} n’est pas dans SOURCES`).toBe(true);
      }
    }
  });

  it.each(PAGES_CONCOURS.map((infos) => [infos.page.chemin, infos] as const))('%s : la liste des sources contient toutes les sources citées', (_chemin, infos) => {
    const listees = new Set(sourcesDeLaPage(infos).map((source) => source.url));
    const citees = [
      ...sourcesEnBref(estPageCpe(infos)),
      ...reglesDeLaPage(infos).flatMap((id) => sourcesDeLaRegle(id, infos)),
      ...points(infos).flatMap((point) => point.sources),
    ];
    for (const source of citees) expect(listees.has(source.url), source.libelle).toBe(true);
    expect(listees.size).toBe(sourcesDeLaPage(infos).length);
  });

  it('toutes les règles expliquées, sauf R18 hors des concours qui ont l’histoire-géographie', () => {
    const toutes = GROUPES_REGLES.flatMap((groupe) => groupe.regles);
    for (const infos of PAGES_CONCOURS) {
      const attendues = ['/capes-interne/', '/caer/'].includes(infos.page.chemin) ? toutes : toutes.filter((id) => id !== 'R18');
      expect(reglesDeLaPage(infos), infos.page.chemin).toEqual(attendues);
      for (const id of reglesDeLaPage(infos)) expect(EXPLICATIONS[id].regle).toMatch(/\S.*\.$/);
    }
  });

  it('CPE : sources propres au concours, comme dans le rapport', () => {
    const cpe = page('/cpe-interne/');
    expect(estPageCpe(cpe)).toBe(true);
    expect(cpe.concours).toEqual([CONCOURS_CPE]);
    expect(sourcesDeLaRegle('R02', cpe)).toEqual([SOURCES.S10, SOURCES.S11]);
    expect(sourcesDeLaRegle('R04', cpe)).toEqual([SOURCES.S11]);
    expect(sourcesDeLaRegle('R16', cpe)).toEqual([SOURCES.S9, SOURCES.S11]);
    expect(sourcesDeLaRegle('R02', page('/capes-interne/'))).toEqual([SOURCES.S1, SOURCES.S2]);
    expect(sourcesDeLaRegle('R02', page('/caer/'))).toEqual([SOURCES.S1, SOURCES.S2]);
  });

  it('CPE : pas de date de dépôt, le calendrier S3 ne couvre pas ce concours', () => {
    expect(sourcesEnBref(true)).not.toContain(SOURCES.S3);
    const depot = lignesEnBref(true).find((ligne) => ligne.regle === 'Dépôt');
    expect(depot?.valeur).not.toMatch(/décembre|23\u00A0h/);
    expect(textes(page('/cpe-interne/')).join(' ')).not.toContain(SESSION.cloture.date);
    for (const point of points(page('/cpe-interne/'))) expect(point.sources).not.toContain(SOURCES.S3);
  });

  it('autres concours : date de dépôt tirée de la session, calendrier cité', () => {
    const depot = lignesEnBref(false).find((ligne) => ligne.regle === 'Dépôt');
    expect(depot?.valeur).toBe(
      `Dans Cyclades, rubrique «\u00A0Mes justificatifs\u00A0», au plus tard le ${SESSION.cloture.date} à ${SESSION.cloture.heure}`,
    );
    expect(sourcesEnBref(false)).toEqual([SOURCES.S1, SOURCES.S2, SOURCES.S3, SOURCES.S4]);
  });

  it('CAPLP et CAPET : les erreurs viennent des jurys du CAPES, et la page le dit', () => {
    for (const chemin of ['/caplp-interne/', '/capet-interne/']) {
      const infos = page(chemin);
      expect(infos.erreurs.intro.texte).toContain('relevées par les jurys du CAPES interne');
      expect(infos.erreurs.intro.texte).toContain('lisez-le aussi');
    }
  });

  it('sections sans RAEP : documentation et éducation musicale au CAPES, métiers de l’alimentation au CAPLP', () => {
    expect(page('/capes-interne/').sections.points.map((point) => point.texte).join(' ')).toMatch(/documentation et éducation musicale/);
    expect(page('/caplp-interne/').sections.points.map((point) => point.texte).join(' ')).toMatch(/sauf métiers de l’alimentation/);
  });

  it('CAER : renvoie aux pages des trois concours publics correspondants', () => {
    expect(page('/caer/').sections.voirAussi).toEqual([
      PAGES_DU_SITE.capesInterne,
      PAGES_DU_SITE.caplpInterne,
      PAGES_DU_SITE.capetInterne,
    ]);
  });

  it('typographie française et aucun mot interdit', () => {
    const tous = PAGES_CONCOURS.flatMap(textes);
    expect(tous.flatMap(erreursTypographiques)).toEqual([]);
    expect(tous.join(' ')).not.toMatch(/\bIA\b|magique|révolution|boost|garanti|ministère/i);
  });
});
