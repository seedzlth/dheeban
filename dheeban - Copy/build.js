// Bundles src/ui.js + style.css into the template.
// dist/page.html  -> publish as the Artifact (no doctype/head/body: the platform wraps it)
// dist/local.html -> same page wrapped in a full document, for local browser tests
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const out = await build({
  entryPoints: ['src/ui.js'], bundle: true, format: 'iife', minify: true, write: false,
  target: 'es2020', legalComments: 'none', charset: 'utf8',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('src/style.css', 'utf8');
const tpl = readFileSync('src/index.template.html', 'utf8');
const page = tpl.replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => js);

mkdirSync('dist', { recursive: true });
writeFileSync('dist/page.html', page);
writeFileSync(
  'dist/local.html',
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding:0}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`,
);
const kb = (Buffer.byteLength(page) / 1024).toFixed(0);
console.log(`built dist/page.html ${kb} KB`);
if (Buffer.byteLength(page) > 1024 * 1024) { console.error('page exceeds 1 MB'); process.exit(1); }

// ---------- standalone site (Socket.io) ----------
const sa = await build({
  entryPoints: ['src/entry-standalone.js'], bundle: true, format: 'iife', minify: true, write: false,
  target: 'es2020', legalComments: 'none', charset: 'utf8',
});
const saJs = sa.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const cut = tpl.indexOf('<svg width="0"');
const headPart = tpl.slice(0, cut).replace('/*STYLE*/', () => css);
const bodyPart = tpl.slice(cut).replace('<script>\n/*SCRIPT*/\n</script>', () => `<script src="/socket.io/socket.io.min.js"></script>\n<script>${saJs}</script>`);
const desc = 'لعبة جماعية عربية مباشرة: مرّر الذئب بإجابة جديدة قبل أن ينفجر الفتيل. العب مع أصدقائك في غرفة خاصة أو عامة، أو جرّب التحدي اليومي وحدك.';
const meta = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#4A1742">
<meta name="description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:title" content="ذيبان">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="__ORIGIN__/logo.png">
<meta property="og:url" content="__ORIGIN__/">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/icon.svg">
<!--ANALYTICS-->`;
mkdirSync('public', { recursive: true });
writeFileSync('public/index.html', `<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n${meta}\n${headPart}</head>\n<body>\n${bodyPart}</body>\n</html>\n`);

const half = tpl.match(/<g id="dh-half">[\s\S]*?<\/g>/)[0];
const sym = tpl.match(/<symbol id="wolf"[^>]*>([\s\S]*?)<\/symbol>/)[1];
writeFileSync('public/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -112 220 220"><defs>${half}</defs><rect x="-110" y="-112" width="220" height="220" rx="52" fill="#E0553F"/><circle r="84" cy="-6" fill="#FFB938"/>${sym}</svg>\n`);
console.log(`built public/index.html ${(Buffer.byteLength(readFileSync('public/index.html')) / 1024).toFixed(0)} KB`);
