import { cp, lstat, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(siteRoot, 'dist');
const runtimeFiles = [
  "index.html",
  "appearance.js",
  "answer-player.css",
  "answer-player.js",
  "closer.css",
  "canopy.js",
  "domie.html",
  "enno.html",
  "nyc.html",
  "job-search.html",
  "lyft-ar.html",
  "lyft-journey.html",
  "ideal-bag.html",
  "case-studies.css",
  "case-studies.js",
  "experience.html",
  "inference.js",
  "photography.html",
  "field-notes.css",
  "studio.css",
  "interior.css",
  "field-notes.js",
  "site-shell.js",
  "gallery.js",
  "gallery-track.js",
  "roof-study.js",
  "experience-cmi.html"
];
const runtimeAssets = [
  ...['dinner1', 'dinner3', 'film1', 'film3', 'friends', 'start'].flatMap(cut =>
    [`assets/answer-${cut}.mp4`, `assets/answer-${cut}.webp`]),
  "assets/analytics-map.png",
  "assets/hong-kong.svg",
  "assets/bag-original.webp",
  "assets/bag-redesign.webp",
  "assets/enno-jobs.webp",
  "assets/enno-vacancy.webp",
  "assets/journey-map.png",
  "assets/lyft-journey.webp",
  "assets/lyft-navigation.webp",
  "assets/lyft-pickup.webp",
  "assets/arrow-down.svg",
  "assets/arrow-up-right.svg",
  "assets/close.svg",
  "assets/columbia-wordmark-dark.svg",
  "assets/columbia-wordmark-light.svg",
  "assets/baskervville-roman.woff2",
  "assets/baskervville-italic.woff2",
  "assets/noto-serif-sc-titles.woff2",
  "assets/OFL-Baskervville.txt",
  "assets/OFL-NotoSerifSC.txt",
  "assets/OFL-Manrope.txt",
  "assets/domie-cad.webp",
  "assets/domie-roof-folded.webp",
  "assets/domie-roof-extended.webp",
  "assets/domie-roof-frames.webp",
  "assets/domie-roof-thumb.webp",
  "assets/enino.png",
  "assets/enno-01.webp",
  "assets/enno-02.webp",
  "assets/enno-03.webp",
  "assets/gallery-scene-dark.webp",
  "assets/gallery-scene.webp",
  "assets/manrope-400.ttf",
  "assets/manrope-600.ttf",
  "assets/menu.svg",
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
  "assets/portrait-cutout.webp",
  "assets/studio-thumb-05.webp",
  "assets/studio-thumb-11.webp",
  "assets/studio-thumb-14.webp",
  "assets/theme-dark.svg",
  "assets/theme-light.svg",
  "assets/theme-system.svg",
  "assets/ucl-wordmark-dark.svg",
  "assets/ucl-wordmark-light.svg",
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

await assertRegularTree(resolve(siteRoot, 'assets'));
await rm(outputRoot, { recursive: true, force: true });
await mkdir(outputRoot, { recursive: true });
await Promise.all(runtimeFiles.map(copyInput));
await mkdir(resolve(outputRoot, 'assets'), { recursive: true });
await Promise.all(runtimeAssets.map(copyInput));

console.log(`Built ${runtimeFiles.length} runtime files and ${runtimeAssets.length} assets into ${relative(siteRoot, outputRoot)}/`);
