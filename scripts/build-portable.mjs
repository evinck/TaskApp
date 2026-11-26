import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const project = fileURLToPath(new URL('../', import.meta.url));
const dist = path.join(project, 'dist');
let html = await readFile(path.join(dist, 'index.html'), 'utf8');

// Vite produces a single entry script and one stylesheet for this app.
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/i);
const stylesheet = html.match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*\bhref="([^"]+)"[^>]*>/i);
if (!script || !stylesheet) {
  throw new Error('Le build Vite doit contenir un script et une feuille de style.');
}

const readAsset = url => readFile(path.join(dist, url.replace(/^\//, '')), 'utf8');
const [js, css, license] = await Promise.all([
  readAsset(script[1]),
  readAsset(stylesheet[1]),
  readFile(path.join(project, 'node_modules/react/LICENSE'), 'utf8'),
]);
const inlineJs = js.replace(/<\/script/gi, '<\\/script');
html = html.replace(script[0], () => `<script type="module">\n/* React et React DOM\n${license}\n*/\n${inlineJs}\n</script>`);
html = html.replace(stylesheet[0], () => `<style>\n${css}\n</style>`);
await writeFile(path.join(project, 'Orbite.html'), html);
console.log('Orbite.html est prêt à ouvrir dans le navigateur.');
