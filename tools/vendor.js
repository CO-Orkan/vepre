// Régénère docs/vendor/ depuis node_modules (à relancer après une mise à jour, ou l'usage d'une nouvelle classe three.js).
import { build } from 'esbuild';
import { copyFile, readFile } from 'node:fs/promises';
const used = new Set();
for (const f of ['scene', 'sculpt', 'ink']) for (const [, name] of (await readFile(`docs/js/${f}.js`, 'utf8')).matchAll(/THREE\.(\w+)/g)) used.add(name);
await build({ stdin: { contents: `export { ${[...used].join(', ')} } from 'three';`, resolveDir: '.' }, bundle: true, minify: true, format: 'esm', outfile: 'docs/vendor/three.js', legalComments: 'inline' });
const A = '@fontsource/alegreya-sans/files/alegreya-sans-latin-';
const copies = { 'peerjs/dist/peerjs.min.js': 'peerjs.min.js', '@fontsource-variable/texturina/files/texturina-latin-wght-normal.woff2': 'texturina.woff2', [`${A}400-normal.woff2`]: 'alegreya-400.woff2', [`${A}400-italic.woff2`]: 'alegreya-400i.woff2', [`${A}700-normal.woff2`]: 'alegreya-700.woff2' };
for (const [from, to] of Object.entries(copies)) await copyFile(`node_modules/${from}`, `docs/vendor/${to}`);
console.log('vendor prêt :', used.size, 'exports three.js');
