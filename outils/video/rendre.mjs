// Rendu de la vidéo de promotion en MP4, au carré (1080 × 1080) et en vertical (1080 × 1920),
// à partir de source.html en mode rendu (?rendu=carre, ?rendu=vertical).
//
// Usage : node outils/video/rendre.mjs   →   outils/video/sortie/ (ignoré par Git)
//
// Outils : Chromium du Playwright épinglé du projet (@playwright/test 1.52.0) et ffmpeg, installé
// à part. Rien ici n'est construit ni déployé avec le site.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SORTIE = path.join(ICI, 'sortie');
const SOURCE = pathToFileURL(path.join(ICI, 'source.html')).href;

const IPS = 30;
const DUREE = 29;
const IMAGES = DUREE * IPS;
const T_MINIATURE = 2.8;
// Sonie cible : -14 LUFS intégrés, crête vraie à -1,5 dBTP avant l'encodage AAC, qui ajoute
// jusqu'à 1 dB de crête ; le fichier livré doit rester sous -1 dBTP.
const SONIE = { I: -14, TP: -1.5, LRA: 11 };
const TOLERANCE_SONIE = 0.5;
const CRETE_MAX_LIVREE = -1;
const FORMATS = [
  { nom: 'carre', largeur: 1080, hauteur: 1080 },
  { nom: 'vertical', largeur: 1080, hauteur: 1920 },
];

// Lance ffmpeg ; `fin` rend son journal (stderr), ou échoue avec la fin de ce journal.
function ffmpeg(args, { entree = false } = {}) {
  const proc = spawn('ffmpeg', ['-hide_banner', '-y', ...(entree ? [] : ['-nostdin']), ...args], {
    stdio: [entree ? 'pipe' : 'ignore', 'ignore', 'pipe'],
  });
  let journal = '';
  proc.stderr.on('data', (d) => { journal += d; });
  // Si ffmpeg s'arrête en cours de route, l'erreur vient de `fin`, pas de l'écriture.
  proc.stdin?.on('error', () => {});
  const fin = new Promise((ok, ko) => {
    proc.on('error', ko);
    proc.on('close', (code) =>
      code === 0 ? ok(journal) : ko(new Error(`ffmpeg ${args.join(' ')}\n${journal.slice(-3000)}`)),
    );
  });
  return { stdin: proc.stdin, fin };
}

function executer(commande, args) {
  return new Promise((ok, ko) => {
    const proc = spawn(commande, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let sortie = '';
    let erreurs = '';
    proc.stdout.on('data', (d) => { sortie += d; });
    proc.stderr.on('data', (d) => { erreurs += d; });
    proc.on('error', ko);
    proc.on('close', (code) => (code === 0 ? ok(sortie) : ko(new Error(`${commande} : ${erreurs}`))));
  });
}

// Mesure de sonie (EBU R128) par le premier passage de loudnorm, après `avant` s'il est donné.
async function mesurerSonie(fichier, avant = '') {
  const filtre = `${avant ? `${avant},` : ''}loudnorm=I=${SONIE.I}:TP=${SONIE.TP}:LRA=${SONIE.LRA}:print_format=json`;
  const journal = await ffmpeg(['-i', fichier, '-map', 'a:0', '-af', filtre, '-f', 'null', '-']).fin;
  const m = JSON.parse(journal.slice(journal.lastIndexOf('{'), journal.lastIndexOf('}') + 1));
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Number.isNaN(Number(v)) ? v : Number(v)]));
}

// loudnorm n'applique un gain linéaire que si la crête vraie reste sous la cible après ce gain.
function lineairePossible(m) {
  return m.input_tp + (SONIE.I - m.input_i) <= SONIE.TP && m.input_lra <= SONIE.LRA;
}

// Chaîne de normalisation à -14 LUFS. Les impacts et les grosses caisses donnent à la bande son
// environ 19 dB d'écart entre crête et sonie : sans limiteur, loudnorm passe en mode dynamique et
// reste sous la cible. On cherche donc le plus petit gain qui, suivi d'un limiteur à 1 dB sous la
// crête visée, permet à loudnorm de finir par un simple gain linéaire.
async function chaineSonie(wav) {
  const brut = await mesurerSonie(wav);
  console.log(`Son brut : ${brut.input_i} LUFS, crête ${brut.input_tp} dBTP, LRA ${brut.input_lra} LU`);
  let avant = '';
  let m = brut;
  if (!lineairePossible(brut)) {
    const limite = SONIE.TP - 1;
    const limiteur = (g) =>
      `volume=${g.toFixed(2)}dB,alimiter=limit=${(10 ** (limite / 20)).toFixed(4)}` +
      ':attack=5:release=50:asc=1:level=false:latency=true';
    // Sonie visée après le limiteur : 0,25 dB sous la cible, le gain linéaire final est minime
    // et la crête reste vers -2,25 dBTP avant l'encodage AAC.
    const cible = SONIE.I - 0.25;
    let bas = SONIE.I - brut.input_i - (SONIE.TP - limite);
    let haut = bas + 20;
    for (let i = 0; i < 12 && haut - bas > 0.05; i++) {
      const g = (bas + haut) / 2;
      const essai = await mesurerSonie(wav, limiteur(g));
      if (essai.input_i < cible) { bas = g; } else { haut = g; }
    }
    avant = limiteur(haut);
    m = await mesurerSonie(wav, avant);
    if (!lineairePossible(m)) { throw new Error(`Normalisation linéaire impossible : ${JSON.stringify(m)}`); }
    console.log(
      `Limiteur : gain ${haut.toFixed(2)} dB, limite ${limite} dBFS ` +
      `(jusqu'à ${(brut.input_tp + haut - limite).toFixed(1)} dB de réduction sur les crêtes), ` +
      `puis ${m.input_i} LUFS, crête ${m.input_tp} dBTP`,
    );
  }
  return `${avant ? `${avant},` : ''}loudnorm=I=${SONIE.I}:TP=${SONIE.TP}:LRA=${SONIE.LRA}` +
    `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
    `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
}

function ecrire(flux, octets) {
  return new Promise((ok) => {
    if (flux.write(octets)) { ok(); } else { flux.once('drain', ok); }
  });
}

async function ouvrir(navigateur, format) {
  const page = await navigateur.newPage({
    viewport: { width: format.largeur, height: format.hauteur },
    deviceScaleFactor: 1,
    colorScheme: 'light',
  });
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') { erreurs.push(m.text()); } });
  await page.goto(`${SOURCE}?rendu=${format.nom}`, { waitUntil: 'load' });
  // Polices chargées et première image dessinée (échoue si une police manque).
  await page.evaluate(() => window.renduPret);
  if (erreurs.length) { throw new Error(`Erreurs dans la page (${format.nom}) :\n${erreurs.join('\n')}`); }
  return page;
}

async function rendreFormat(page, format, filtreSon, wav) {
  const base = path.join(SORTIE, `au-propre-${format.nom}`);

  await page.evaluate((t) => window.allerA(t), T_MINIATURE);
  await page.screenshot({ path: `${base}-miniature.png`, type: 'png' });

  const encodeur = ffmpeg([
    '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'png', '-i', '-',
    '-i', wav,
    '-map', '0:v', '-map', '1:a',
    // Couleurs : conversion et marquage BT.709, sinon le bleu encre et le rouge dérivent. setparams
    // remplace la courbe sRGB héritée des PNG, que QuickTime et Safari afficheraient autrement.
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,' +
      'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709',
    // Niveau 4.1 : lisible par tous les téléphones (x264 choisirait 5.0 en vertical).
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-level:v', '4.1',
    '-pix_fmt', 'yuv420p', '-r', String(IPS),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-af', filtreSon,
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart',
    `${base}.mp4`,
  ], { entree: true });

  for (let i = 0; i < IMAGES; i++) {
    await page.evaluate((t) => window.allerA(t), i / IPS);
    const image = await page.screenshot({ type: 'png' });
    await Promise.race([ecrire(encodeur.stdin, image), encodeur.fin]);
    if ((i + 1) % (IPS * 5) === 0 || i + 1 === IMAGES) {
      console.log(`  ${format.nom} : ${i + 1} / ${IMAGES} images`);
    }
  }
  encodeur.stdin.end();
  await encodeur.fin;
  return `${base}.mp4`;
}

// Contrôle du fichier livré : dimensions, images, couleurs, son et sonie.
async function verifier(fichier, format) {
  const infos = JSON.parse(await executer('ffprobe', [
    '-v', 'error', '-of', 'json', '-show_entries',
    'stream=codec_type,codec_name,profile,level,width,height,pix_fmt,color_space,color_transfer,color_primaries,r_frame_rate,nb_frames,sample_rate,channels,bit_rate:format=duration',
    fichier,
  ]));
  const video = infos.streams.find((s) => s.codec_type === 'video');
  const son = infos.streams.find((s) => s.codec_type === 'audio');
  const sonie = await mesurerSonie(fichier);
  const problemes = [];
  if (video.codec_name !== 'h264') { problemes.push(`codec ${video.codec_name}`); }
  if (video.width !== format.largeur || video.height !== format.hauteur) { problemes.push(`taille ${video.width} × ${video.height}`); }
  if (video.pix_fmt !== 'yuv420p') { problemes.push(`pixels ${video.pix_fmt}`); }
  const couleurs = [video.color_space, video.color_transfer, video.color_primaries];
  if (couleurs.some((c) => c !== 'bt709')) { problemes.push(`couleurs ${couleurs.join('/')}`); }
  if (video.r_frame_rate !== `${IPS}/1`) { problemes.push(`cadence ${video.r_frame_rate}`); }
  if (Number(video.nb_frames) !== IMAGES) { problemes.push(`${video.nb_frames} images`); }
  if (!son || son.codec_name !== 'aac' || son.sample_rate !== '48000') { problemes.push('son AAC 48 kHz absent'); }
  if (Math.abs(sonie.input_i - SONIE.I) > TOLERANCE_SONIE) { problemes.push(`sonie ${sonie.input_i} LUFS`); }
  if (sonie.input_tp > CRETE_MAX_LIVREE) { problemes.push(`crête ${sonie.input_tp} dBTP`); }
  console.log(
    `${path.basename(fichier)} : ${video.width} × ${video.height}, ${video.codec_name} ${video.profile}, ` +
    `${video.pix_fmt} ${video.color_space}/${video.color_transfer}/${video.color_primaries}, niveau ${video.level / 10}, ${video.nb_frames} images à ${video.r_frame_rate}, ` +
    `${Number(infos.format.duration).toFixed(2)} s ; ${son?.codec_name} ${son?.sample_rate} Hz ` +
    `${Math.round(Number(son?.bit_rate) / 1000)} kb/s ; sonie ${sonie.input_i} LUFS, crête ${sonie.input_tp} dBTP`,
  );
  if (problemes.length) { throw new Error(`${path.basename(fichier)} non conforme : ${problemes.join(', ')}`); }
}

await mkdir(SORTIE, { recursive: true });
const navigateur = await chromium.launch();
try {
  const fichiers = [];
  let filtreSon = null;
  const wav = path.join(SORTIE, 'au-propre.wav');
  for (const format of FORMATS) {
    const page = await ouvrir(navigateur, format);
    if (!filtreSon) {
      // Bande son rendue une fois, identique pour les deux formats.
      const base64 = await page.evaluate(() => window.rendreAudio());
      await writeFile(wav, Buffer.from(base64, 'base64'));
      console.log(`Son : ${wav}`);
      filtreSon = await chaineSonie(wav);
    }
    console.log(`Rendu ${format.nom} (${format.largeur} × ${format.hauteur})…`);
    fichiers.push([await rendreFormat(page, format, filtreSon, wav), format]);
    await page.close();
  }
  for (const [fichier, format] of fichiers) { await verifier(fichier, format); }
} finally {
  await navigateur.close();
}
