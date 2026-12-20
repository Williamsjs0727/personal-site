import { cp, lstat, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(siteRoot, 'dist');
const runtimeFiles = [
  "answer-player.css",
  "answer-player.js",
  "appearance.js",
  "bag.css",
  "case-studies.css",
  "case-studies.js",
  "city-detail.css",
  "closer.css",
  "cmi.css",
  "domie.html",
  "enno.html",
  "experience-cmi.html",
  "experience.html",
  "field-notes.css",
  "films.css",
  "folio.css",
  "gallery-track.js",
  "gallery.js",
  "harbour.css",
  "ideal-bag.html",
  "index.html",
  "inference.css",
  "inference.js",
  "interior.css",
  "job-search.html",
  "lyft-ar.html",
  "lyft-journey.html",
  "navigation.css",
  "next.css",
  "nyc.html",
  "photo-archive.css",
  "photography.html",
  "ride.css",
  "roof-study.js",
  "site-shell.js",
  "src/bag/study.js",
  "src/career/page.js",
  "src/cinema/domie-case.js",
  "src/folio/study.js",
  "src/idc/tour.js",
  "src/lyft/ride.js",
  "src/next.js",
  "src/photography/archive.js",
  "src/wall-worker.js",
  "stack-tour.css",
  "studio.css"
];
const runtimeAssets = [
  "assets/BufferGeometryUtils-DoViSu4u.js",
  "assets/OFL-Baskervville.txt",
  "assets/OFL-Manrope.txt",
  "assets/OFL-NotoSerifSC.txt",
  "assets/RoomEnvironment-BO9erH1T.js",
  "assets/RoundedBoxGeometry-CQ2282bi.js",
  "assets/analytics-map.png",
  "assets/answer-dinner1.mp4",
  "assets/answer-dinner1.webp",
  "assets/answer-dinner3.mp4",
  "assets/answer-dinner3.webp",
  "assets/answer-film1.mp4",
  "assets/answer-film1.webp",
  "assets/answer-film3.mp4",
  "assets/answer-film3.webp",
  "assets/answer-friends.mp4",
  "assets/answer-friends.webp",
  "assets/answer-start.mp4",
  "assets/answer-start.webp",
  "assets/arrow-down.svg",
  "assets/arrow-up-right.svg",
  "assets/bag-original.webp",
  "assets/bag-redesign.webp",
  "assets/baskervville-italic.woff2",
  "assets/baskervville-roman.woff2",
  "assets/camera-B_o9zwCn.js",
  "assets/close.svg",
  "assets/cmi-wordmark.png",
  "assets/columbia-wordmark-dark.svg",
  "assets/columbia-wordmark-light.svg",
  "assets/dome-DRaQfSeQ.js",
  "assets/domie-cad.webp",
  "assets/domie-roof-extended.webp",
  "assets/domie-roof-folded.webp",
  "assets/domie-roof-frames.webp",
  "assets/domie-roof-thumb.webp",
  "assets/enino.png",
  "assets/enno-01.webp",
  "assets/enno-02.webp",
  "assets/enno-03.webp",
  "assets/enno-jobs.webp",
  "assets/enno-vacancy.webp",
  "assets/films/domie-course.mp4",
  "assets/films/lyft.mp4",
  "assets/gallery-scene-dark.webp",
  "assets/gallery-scene.webp",
  "assets/harbour.webp",
  "assets/hong-kong.svg",
  "assets/index-CJw-xPhh.js",
  "assets/index-DJQhOO-J.css",
  "assets/journey-map.png",
  "assets/lyft-journey.webp",
  "assets/lyft-navigation.webp",
  "assets/lyft-pickup.webp",
  "assets/manrope-400.ttf",
  "assets/manrope-400.woff2",
  "assets/manrope-600.ttf",
  "assets/manrope-600.woff2",
  "assets/menu.svg",
  "assets/motion-buffer-us1lgBua.js",
  "assets/noto-serif-sc-titles.woff2",
  "assets/object-CBOsBrgX.js",
  "assets/photo-01.webp",
  "assets/photo-02.webp",
  "assets/photo-03.webp",
  "assets/photo-04.webp",
  "assets/photo-05.webp",
  "assets/photo-06.webp",
  "assets/photo-07.webp",
  "assets/photo-08.webp",
  "assets/photo-09.webp",
  "assets/photo-10.webp",
  "assets/photo-11.webp",
  "assets/photo-12.webp",
  "assets/photo-13.webp",
  "assets/photo-14.webp",
  "assets/photo-15.webp",
  "assets/photo-16.webp",
  "assets/photo-17.webp",
  "assets/photo-18.jpeg",
  "assets/player-Ch2Gzx48.js",
  "assets/portrait-cutout.webp",
  "assets/preload-helper-ckwbz45p.js",
  "assets/prepare-scene-Bk7PUOko.js",
  "assets/proofs/photo-01.webp",
  "assets/proofs/photo-02.webp",
  "assets/proofs/photo-03.webp",
  "assets/proofs/photo-04.webp",
  "assets/proofs/photo-05.webp",
  "assets/proofs/photo-06.webp",
  "assets/proofs/photo-07.webp",
  "assets/proofs/photo-08.webp",
  "assets/proofs/photo-09.webp",
  "assets/proofs/photo-10.webp",
  "assets/proofs/photo-11.webp",
  "assets/proofs/photo-12.webp",
  "assets/proofs/photo-13.webp",
  "assets/proofs/photo-14.webp",
  "assets/proofs/photo-15.webp",
  "assets/proofs/photo-16.webp",
  "assets/proofs/photo-17.webp",
  "assets/proofs/photo-18.webp",
  "assets/relief-CYNFltc9.js",
  "assets/room-stops-Bz7CDTmj.js",
  "assets/sample-7pikh4h3.js",
  "assets/scene-CD-8Tojw.js",
  "assets/scene-CV7BPyFl.js",
  "assets/scene-HJ3wzo52.js",
  "assets/studio-thumb-05.webp",
  "assets/studio-thumb-11.webp",
  "assets/studio-thumb-14.webp",
  "assets/theme-dark.svg",
  "assets/theme-light.svg",
  "assets/theme-system.svg",
  "assets/three-core-CxTxvhS6.js",
  "assets/tour-Ck_O2ahw.js",
  "assets/tour-DQGekKiX.js",
  "assets/tour-bteVHTXx.css",
  "assets/ucl-wordmark-dark.svg",
  "assets/ucl-wordmark-light.svg",
  "assets/visit-BlVRlGYP.js",
  "assets/wall-C2IAsozb.js",
  "assets/wechat.jpg",
  "assets/wechat_en.jpg"
];

function insideSiteRoot(path) {
  const rel = relative(siteRoot, path);
  return rel && !rel.startsWith(`..${sep}`) && rel !== '..';
}

async function assertRegularTree(path) {
  const entry = await lstat(path);
  if (entry.isSymbolicLink()) {
    throw new Error(`Refusing symbolic link in release input: ${relative(siteRoot, path)}`);
  }
  if (entry.isDirectory()) {
    for (const name of await readdir(path)) {
      await assertRegularTree(resolve(path, name));
    }
    return;
  }
  if (!entry.isFile()) {
    throw new Error(`Refusing non-file release input: ${relative(siteRoot, path)}`);
  }
}

async function assertInput(path) {
  if (!insideSiteRoot(path)) throw new Error(`Release input escapes site root: ${path}`);
  await assertRegularTree(path);
  if (!(await stat(path)).isFile()) throw new Error(`Expected a file: ${relative(siteRoot, path)}`);
}

async function copyInput(relativePath) {
  const source = resolve(siteRoot, relativePath);
  await assertInput(source);
  await cp(source, resolve(outputRoot, relativePath), { force: true, verbatimSymlinks: true });
}

const analyticsPages = new Set([
  'index.html', 'domie.html', 'enno.html', 'ideal-bag.html', 'job-search.html',
  'lyft-journey.html', 'nyc.html', 'experience.html', 'experience-cmi.html', 'photography.html'
]);
const configPath = resolve(siteRoot, 'umami-site.json');
await assertInput(configPath);
const { websiteId } = JSON.parse(await readFile(configPath, 'utf8'));
if (typeof websiteId !== 'string' || (websiteId !== '' &&
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(websiteId))) {
  throw new Error('umami-site.json requires a public Umami website UUID v4 or an empty websiteId');
}
if (websiteId) await assertInput(resolve(siteRoot, 'portfolio-analytics.js'));

await assertRegularTree(resolve(siteRoot, 'assets'));
await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });
await Promise.all(runtimeFiles.map(copyInput));
await mkdir(resolve(outputRoot, 'assets'), { recursive: true });
await Promise.all(runtimeAssets.map(copyInput));
if (websiteId) {
  await copyInput('portfolio-analytics.js');
  for (const page of analyticsPages) {
    const destination = resolve(outputRoot, page);
    const html = await readFile(destination, 'utf8');
    if (!html.includes('</head>')) throw new Error(`Analytics insertion point missing in ${page}`);
    await writeFile(destination, html.replace('</head>',
      `  <script defer src="/portfolio-analytics.js" data-website-id="${websiteId}"></script>\n</head>`));
  }
}

console.log(`Built ${runtimeFiles.length} runtime files and ${runtimeAssets.length} assets into ${relative(siteRoot, outputRoot)}/`);
