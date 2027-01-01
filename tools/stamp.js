// Versionne les modules dans index.html, pour qu'un navigateur ne mélange jamais deux publications.
// À lancer avant chaque commit qui touche docs/ : npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const v = (f) => createHash('sha256').update(readFileSync(`docs/${f}`)).digest('hex').slice(0, 8);
const mods = [...readdirSync('docs/js').map((f) => `js/${f}`), 'vendor/three.js'];
const map = { imports: Object.fromEntries(mods.map((f) => [`./${f}`, `./${f}?v=${v(f)}`])) };
let h = readFileSync('docs/index.html', 'utf8');
h = h.replace(/<script type="importmap">.*?<\/script>\n/s, '').replace(/<link rel="modulepreload".*?>\n/, '');
h = h.replace(/style\.css(\?v=\w+)?"/, `style.css?v=${v('style.css')}"`).replace(/js\/main\.js(\?v=\w+)?"/, `js/main.js?v=${v('js/main.js')}"`);
h = h.replace('</head>', `<script type="importmap">${JSON.stringify(map)}</script>\n<link rel="modulepreload" href="vendor/three.js?v=${v('vendor/three.js')}">\n</head>`);
writeFileSync('docs/index.html', h);
console.log('index.html versionné');
