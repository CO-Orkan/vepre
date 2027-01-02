// Interface : messages de la table, file d'animation, écrans. Aucune règle ici, tout vient du moteur.
import { Net, local, savedGame } from './net.js';
import { Stage } from './scene.js';
import { EMOTES, SIGNS } from './room.js';
import { atGate, campHeal, canPlay, schemeCost, destinations, dist, boostCost, opened, steps, targets, unit, emberOf } from './combat.js';
import { CARDS, card, fill, values } from './cards.js';
import { EVENTS, FLOORS, FOES, GLOOM, HEROES, PACKS, RELICS, SCHEMES, SONGS, TRAITS, lair, starter } from './content.js';
import { icon, RELIC_ICON, ROOM_ICON } from './icons.js';
import { ambience, enter, levels, play as sound, setVolume } from './audio.js';
import { RULES, SUN_RULES } from './rules.js';
import { LINES, explain } from './glossary.js';
import { effectsOn } from './effects.js';
import { Fx, styleOf } from './fx.js';
import { spectacle, GRAND } from './spectacle.js';
import { FEATS, KEY, clean, fromCode, record, toCode, unlock } from './registry.js';
import { Horizon } from './horizon.js';
import { TABS, epitaph, gloomList, ledger, nth, packCards, plural, spread } from './ledger.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/« | (?=[»:;!?])/g, (m) => m.replace(' ', '\u00a0')); // espaces insécables du français
const app = $('#app'), tags = $('#tags'), over = $('#over'), book = $('#book');
const stage = new Stage($('#stage'));
const horizon = new Horizon($('#sky'));
const net = new Net(receive);
let M = null;            // dernier message d'état affiché
let sel = null;          // { i, mode: play | boost | step, to }
let cur = 0;             // héros dirigé (utile seul, avec deux héros)
let keep = {};           // carte gardée, par héros
let roomPick = null, campPick = null, gravePick = null, busy = false, offline = false;
const queue = [], scenes = [];
const first = (n) => n.split(' ')[0];
const G = () => M?.game;
const ours = (i) => G()?.heroes[i]?.seat === M.me;
const own = () => G().heroes.flatMap((h, i) => (h.seat === M.me ? [i] : []));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const act = (a) => net.send({ t: 'act', a });

// --- Messages -----------------------------------------------------------------------
function receive(m) {
  if (m.t === 'state') { offline = false; queue.push(m); pump(); } else if (m.t === 'welcome') { history.replaceState(null, '', net.solitary ? location.pathname : `#${m.code}`); bequeath(); }
  else if (m.t === 'error') { toast(m.msg, 'bad'); } else if (m.t === 'emote') bubble(m.by, EMOTES[m.i]);
  else if (m.t === 'point') ping(m.by, m.cell);
  else if (m.t === 'offline') { offline = true; toast('Connexion perdue. On essaie de rejoindre la table…', 'bad'); } else if (m.t === 'closed' || m.t === 'replaced') { M = null; queue.length = 0; scenes.length = 0; home(m.t === 'closed' ? "L'hôte a fermé la table." : 'Tu as rejoint cette table depuis un autre onglet.'); }
}
// --- Le Registre -----------------------------------------------------------------------
let reg = clean(local.get(KEY)), tab = 'runs', regDraft = '', regAsked = null, inscribed = null;
const keepReg = (r) => { reg = r; local.set(KEY, reg); };
addEventListener('storage', (e) => { if (e.key === KEY) reg = clean(local.get(KEY)); }); // un autre onglet vient d'écrire
/** Confie mes morts à la table : l'hôte en choisit un ou deux au départ. */
const bequeath = () => net.send({ t: 'legacy', graves: reg.graves, gloom: reg.gloom, peace: reg.peace, deep: reg.feats.includes('couchant') });
/** Inscrit l'expédition finie, une seule fois, même après un rechargement. */
function inscribe() {
  const g = G(); if (inscribed?.seed === g.seed) return inscribed;
  reg = clean(local.get(KEY));
  const r = record(reg, g, M.me); if (r.fresh) { keepReg(r.reg); bequeath(); }
  return inscribed = { seed: g.seed, ...r };
}
const KIT = () => ({ esc, pic, icon, deckHtml, first });
function openLedger(t = tab) { tab = TABS[t] ? t : 'runs'; const at = book.open ? book.scrollTop : 0, same = book.open && $('.ledger', book)?.dataset.tab === tab; openBook(ledger(reg, tab, KIT(), { draft: regDraft, asked: regAsked })); $('.ledger', book).dataset.tab = tab; if (same) book.scrollTop = at; }
async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    const m = queue.shift();
    stage.pace = queue.length > 2 ? 0.45 : 1;
    // Une erreur d'affichage ne doit jamais figer la partie : on montre l'état reçu, et la suite reste jouable.
    try { await show(m); } catch (e) { console.error(e); M = m; try { render(); } catch (e2) { console.error(e2); toast('Cet écran n’a pas pu s’afficher. Recharge la page : ta partie est gardée.', 'bad'); } }
  }
  busy = false;
}
/** Joue les événements d'un message, puis affiche l'état final. */
async function show(m) {
  const C = m.game?.combat, was = G()?.combat; shady = null;
  for (const [i, e] of (m.events ?? []).entries()) {
    if (e.t === 'play') { const rest = m.events.slice(i + 1), end = rest.findIndex((x) => ['play', 'foes', 'round'].includes(x.t)); e.touched = [...new Set((end < 0 ? rest : rest.slice(0, end)).filter((x) => ['hit', 'heal'].includes(x.t)).map((x) => x.id))]; } // qui la carte va toucher, pour viser juste
    if (e.t === 'combat') { if (!m.events.some((x) => x.t === 'enter')) await portal(m.game.depth); M = { ...m, events: [] }; sel = null; keep = {}; stage.arena(C, `c${C?.id}`, m.game.depth); if (e.kind === 'boss') scenes.push({ kind: 'tale', title: FLOORS[m.game.depth].bossName, text: FLOORS[m.game.depth].tale }); render(); continue; }
    if (e.t === 'tale' || e.t === 'loot') { scenes.push({ kind: e.t, ...e, names: m.game.heroes.map((h) => h.name) }); sound(e.t === 'loot' ? 'loot' : 'door'); continue; }
    await animate(e, C);
  }
  if (was && !C) { await wait(m.events.some((e) => e.t === 'over' && e.how === 'won') && !fx.calm.matches ? 1250 : 650); stage.mark({}); }
  const turn = was && C && was.round !== C.round;
  M = m;
  if (turn || !C) { sel = null; keep = {}; }
  if (G() && !ours(cur)) cur = own()[0] ?? 0;
  if (C && ours(cur)) { const u = unit(C, `h${cur}`); if (!u || u.out || u.ready) cur = own().find((i) => { const x = unit(C, `h${i}`); return x && !x.out && !x.ready; }) ?? cur; }
  render();
}
// --- Animation des cartes : elle quitte la main, se montre, puis son effet part vers la cible --------------------------------
const fx = new Fx($('#fx'));
/** La porte de la salle se dresse devant vous, s'ouvre, et vous avancez. Le décor change pendant qu'elle est fermée. */
const portal = async (depth = G()?.depth ?? 1) => {
  if (fx.calm.matches || document.hidden) return;
  const old = $('#porch'), n = Math.min(4, Math.max(1, depth)), d = document.createElement('div'); if (old) return;
  d.id = 'porch'; d.className = 'room'; d.style.cssText = `--leaf:url(${new URL(`art/salle-${n}.webp`, document.baseURI)});--fire:url(${new URL(`art/salle-feu-${n}.webp`, document.baseURI)})`;
  d.innerHTML = '<div class="scene"><i class="wall"></i><i class="floor"></i><i class="hole"></i><div class="doors"><i class="leaf"></i><i class="leaf"></i></div><i class="frame"></i><i class="hung"></i><i class="hung"></i><i class="veil-in"></i><i class="sunlit"></i></div>';
  await Promise.race([Promise.all([`salle-${n}`, `salle-feu-${n}`, 'portail', 'maconnerie', 'lanterne'].map((x) => { const i = new Image(); i.src = `art/${x}.webp`; return i.decode().catch(() => {}); })), wait(900)]);
  for (let i = 0; i < 10; i++) { const e = document.createElement('em'), r = Math.random; e.style.cssText = `--x:${(r() - 0.5) * 46};--y:${46 + r() * 44};--t:${3 + r() * 3}s;--w:${-r() * 6}s;--d:${(r() - 0.5) * 90}`; d.firstChild.append(e); }
  const leave = () => d.remove(), skip = () => { d.style.pointerEvents = 'none'; d.style.transition = 'opacity .2s'; d.style.opacity = 0; setTimeout(leave, 220); };
  d.addEventListener('pointerdown', skip, { once: true }); document.body.append(d); void d.offsetWidth; d.classList.add('lit');
  setTimeout(() => d.classList.add('open'), 780); setTimeout(leave, 2750);
  await wait(560); // fermée : on peut changer de salle derrière
};
/** Un bandeau qui passe au milieu de l'écran. `cls` : foe, turn, won, lost. */
function banner(text, cls = '', ms = 950, img = '') { if (fx.calm.matches || document.hidden) return; for (const o of document.querySelectorAll('.omen')) o.remove(); const d = document.createElement('div'); d.className = `omen ${cls}`; d.style.animationDuration = `${ms}ms`; d.innerHTML = `${img ? pic(img) : ''}<span>${text}</span>`; document.body.append(d); setTimeout(() => d.remove(), ms); }
const heart = () => ({ x: innerWidth / 2, y: innerHeight * 0.45 });
/** La carte choisie rejoint le deck de son héros. */
function keepCard(el, h) {
  const a = middle(el), b = middle($(`.party [data-hero="${h}"] .bust`)); if (!a || !b || fx.calm.matches) return;
  const box = document.createElement('div'), r = el.getBoundingClientRect(), K = card(el.dataset.ref), c = HUE[K.rar] ?? '#f1e7d0'; box.className = 'keep'; box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; box.append(el.cloneNode(true)); document.body.append(box); el.style.visibility = 'hidden';
  fx.pace = 1; fx.wave(a, c, r.width * 1.3, 500); fx.sparks(a, c, GRAND.has(K.rar) ? 46 : 20, { s: GRAND.has(K.rar) ? 2 : 1.2, ms: 700 });
  box.animate([{ transform: 'none' }, { transform: 'scale(1.12) rotate(-2deg)', offset: 0.35, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: `translate(${b.x - a.x}px,${b.y - a.y}px) scale(.12) rotate(12deg)`, opacity: 0.3 }], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.finally(() => { box.remove(); fx.sparks(b, c, 14, { s: 0.7 }); });
}
let shady = null, played = null, style = 'steel', force = 1; // carte que je viens de jouer ; style du dernier coup de héros
const scaleOf = (id) => Math.max(0.45, Math.min(1.5, Math.abs(stage.project(id, 0).y - stage.project(id, stage.height(id)).y) / 120));
const chest = (id) => stage.project(id, stage.height(id) * 0.5);
const middle = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } : null; };
async function throwCard(e, K, C) {
  const h = +e.id.slice(1), mine = ours(h), hand = mine && h === cur ? [...document.querySelectorAll('.hand .card')] : [], el = hand.find((x) => +x.dataset.card === played?.i && x.dataset.ref === e.card) ?? hand.find((x) => x.dataset.ref === e.card);
  const a = middle(el) ?? middle($(`.party [data-hero="${h}"] .bust`)), caster = chest(e.id), b = e.to === null ? caster : typeof e.to === 'string' ? (e.to === e.id ? caster : chest(e.to)) : stage.project(e.to, 0.2), near = typeof e.to === 'string' && Math.hypot(...['x', 'z'].map((k) => stage.units.get(e.to)?.mesh.position[k] - stage.units.get(e.id)?.mesh.position[k])) < 1.2, s = scaleOf(e.id);
  played = null; fx.pace = stage.pace; style = e.boost ? 'fire' : styleOf(K); force = GRAND.has(K.rar) ? 1.45 : 1;
  if (GRAND.has(K.rar) && !fx.calm.matches && !document.hidden) { // épique ou légendaire : toute la table regarde
    if (el) el.style.visibility = 'hidden';
    const spot = (id) => ({ ...chest(id), foot: stage.project(id, 0) }), ids = [...stage.units.keys()], foes = ids.filter((id) => id[0] !== 'h'), on = (e.touched ?? []).filter((id) => stage.units.has(id)), struck = on.filter((id) => id[0] !== 'h'), here = unitOf(e.id, C)?.c;
    await spectacle({ K, html: cardHtml(e.card, { tag: 'div' }), name: esc(first(G()?.heroes[h]?.name ?? '')), rarity: `<i class="${K.rar}">${RAR[K.rar]}</i>`, cls: K.cls, from: a, me: caster, foot: stage.project(e.id, 0), target: typeof e.to === 'string' ? spot(e.to) : null, foes: (struck.length || e.touched ? struck : foes).map(spot), allies: (K.id === 'absolution' ? [...new Set([e.id, ...on.filter((id) => id[0] === 'h')])] : ids.filter((id) => id[0] === 'h')).map(spot), cells: (C?.traps ?? []).filter((t) => here !== undefined && dist(C, t.c, here) === 1).map((t) => stage.project(t.c, 0)), dread: middle($('.dread .drops')), s, hot: e.boost }, { fx, stage, sound });
    return K.to?.walk ? undefined : motion(e, K, near);
  }
  if (a && !fx.calm.matches && !document.hidden) {
    if (el) el.style.visibility = 'hidden';
    const box = document.createElement('div'), tall = innerWidth < 760, W = 156, H = 204, at = (p, k, r = 0) => `translate(${p.x - W / 2}px,${p.y - H / 2}px) scale(${k}) rotate(${r}deg)`;
    box.className = `flyer ${e.boost ? 'hot' : ''} ${e.relay ? 'linked' : ''}`; box.innerHTML = cardHtml(e.card, { tag: 'div' }); document.body.append(box);
    // La mienne passe au centre en un éclair ; celle d'un autre reste assez longtemps pour être lue.
    const show = mine || tall ? { x: innerWidth / 2, y: innerHeight * (tall ? 0.46 : 0.4) } : { x: Math.min(innerWidth / 2, a.x + 300), y: Math.max(130, Math.min(innerHeight - 130, a.y + 20)) }, t1 = mine ? 210 : 260, hold = mine ? 130 : 520, t2 = 190, all = (t1 + hold + t2) * stage.pace, big = mine ? 1.12 : 1.2;
    const run = box.animate([{ transform: at(a, a.w / W, 0), offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: at(show, big, -2), offset: t1 / (t1 + hold + t2) }, { transform: at(show, big * 1.03, 1), opacity: 1, offset: (t1 + hold) / (t1 + hold + t2), easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: at(caster, 0.1, 14), opacity: 0.2 }], { duration: all, fill: 'forwards' });
    if (e.boost) setTimeout(() => { for (const dx of [-58, 0, 58]) fx.flames({ x: show.x + dx, y: show.y + 100 }, 9, 1.2); }, t1 * stage.pace);
    await Promise.race([run.finished, wait(all + 250)]); box.remove(); // un onglet en veille n'anime plus : on n'attend pas pour toujours
  }
  if (shady && K.to?.walk) return; // l'ombre suffit : voir Stage.#slip
  if (K.id === 'fumee') { sound('smoke'); stage.cloud('veil', e.id); }
  await motion(e, K, near);
  await Promise.race([fx.cast(K, { a: typeof e.to === 'string' && e.to !== e.id ? stage.tip(e.id) : caster, b: e.to === null ? null : b, foot: stage.project(e.id, 0), near, s, boost: e.boost }), wait(900)]);
  if (K.id === 'nuage') { sound('smoke'); stage.cloud('toxic', e.to); await wait(fx.calm.matches ? 0 : 420 * stage.pace); }
}
/** Le héros fait le geste de sa carte. Rend la main quand le coup porte, ou quand le trait part. */
let turnabout = 0;
function motion(e, K, near) {
  const n = values(e.card), foe = typeof e.to === 'string' && e.to[0] !== 'h', st = styleOf(K), blade = ['steel', 'shadow'].includes(st) || (st === 'fire' && ['aldric', 'brom', 'nyra'].includes(K.cls));
  const kind = foe ? (near && (blade || !n.d) ? (n.g || turnabout++ % 3 === 2 ? 'alt' : 'hit') : 'far') : typeof e.to === 'number' ? 'far' : e.to && e.to !== e.id ? 'bless' : n.d ? 'far' : n.g ? 'guard' : 'bless';
  return Promise.race([stage.gesture(e.id, kind, e.to), wait(1200)]);
}
const TRAILS = { aldric: '#fffaf0', nyra: '#7fd0bd', ezekiel: '#a5efdb', seraphine: '#fff6dc', brom: '#f1e7d0', morrigan: '#8fe3c4', silas: '#f1e7d0', vesper: '#ff6079' };
stage.onTrail = (id, part, ms) => { const k = stage.units.get(id), hero = id[0] === 'h'; if (k) fx.trail(() => stage.tip(id, part), () => stage.tip(id, part, 0.5), hero ? (style === 'fire' ? '#ff8b3d' : TRAILS[k.look] ?? '#f1e7d0') : k.look === 'allumeur' || k.look === 'forgeur' ? '#ff8b3d' : '#ff6079', ms, scaleOf(id)); };
stage.onVoice = (id, on) => { if (fx.calm.matches) return; const p = stage.project(id, 0.15), s = scaleOf(id); for (const d of [-34, 34]) { const q = { x: p.x + d * s, y: p.y }; if (on) fx.flames(q, 7, 0.7 * s); else fx.smoke(q, '#8d8470', 0.45 * s); } };
stage.onStep = (at) => { const p = stage.spot(at); fx.dust(p, 0.9); };
/** Le Revenant montre la carte qu'il tire de son ancien deck. */
async function hauntCard(e) {
  const a = chest(e.id), s = scaleOf(e.id); sound('card'); fx.eyes({ x: a.x, y: a.y - 12 * s }, 1.2 * s, e.ally ? '#ff8b3d' : undefined);
  if (fx.calm.matches || document.hidden) return float(e.id, card(e.card).name, 'word');
  const box = document.createElement('div'), tall = innerWidth < 760, W = 156, H = 204, x = Math.max(8, Math.min(innerWidth - W - 8, a.x - W / 2)), y = Math.max(tall ? 120 : 70, a.y - H - 40 * s);
  box.className = `flyer haunted ${e.ally ? 'kin' : ''}`; box.innerHTML = cardHtml(e.card, { tag: 'div' }); document.body.append(box);
  const at = (dy, k, r) => `translate(${x}px,${y + dy}px) scale(${k}) rotate(${r}deg)`, run = box.animate([{ transform: at(90, 0.25, 9), opacity: 0 }, { transform: at(0, 1, -2), opacity: 1, offset: 0.2 }, { transform: at(-4, 1.02, 1), opacity: 1, offset: 0.8 }, { transform: at(-30, 0.9, 4), opacity: 0 }], { duration: 1050 * stage.pace, easing: 'ease-out' });
  fx.smoke({ x: x + W / 2, y: y + H }, e.ally ? '#c98f93' : '#58b09c', 1.2);
  await Promise.race([run.finished, wait(1300)]); box.remove();
}
/** Chaque ennemi frappe à sa façon. Rend la main au moment où le coup porte. */
const FOE_STYLE = { rampant: 'claw', veilleur: 'crush', mouchette: 'bite', arbaletrier: 'quarrel', concierge: 'crush', penitent: 'crush', choriste: 'quarrel', reliquaire: 'claw', bedeau: 'quarrel', ossuaire: 'crush', basse: 'crush', tenor: 'claw', soprano: 'claw', coulee: 'fire', forgeur: 'crush', aveugle: 'claw', chainier: 'quarrel', mineur: 'quarrel', allumeur: 'fire', couvrefeu: 'crush' };
let foeStyle = 'claw', seared = null, linked = null, trapped = null, thief = null; // style de l'attaque en cours ; unité prise dans un piège
const unitOf = (id, C) => (C && unit(C, id)) ?? (G()?.combat && unit(G().combat, id));
async function foeStrike(e, C) {
  const type = unitOf(e.id, C)?.type, a = chest(e.id), b = chest(e.to), s = scaleOf(e.to), blow = { ...e, type };
  fx.pace = stage.pace; foeStyle = FOE_STYLE[type] ?? 'claw';
  if (!e.ally) fx.eyes({ x: a.x, y: a.y - 8 * s }, s);
  if (e.act === 'card') { const far = Math.hypot(a.x - b.x, a.y - b.y) > 120 * s, hue = e.ally ? '#fff1d6' : '#ffa3b1', deep = e.ally ? '#ff8b3d' : '#ff6079'; if (e.ally) foeStyle = 'holy'; if (far) { const go = stage.gesture(e.id, 'far', e.to); if (!e.ally) fx.aim(a, b); await go; sound(e.ally ? 'beam' : 'cri'); fx.bolt(a, b, hue, 360); await fx.orb(a, b, hue, { r: 9 }); fx.wave(b, deep, 60 * s, 360); } else { sound('heave'); await stage.play(blow, C); fx.slash(b, deep, 1.1 * s, 0.6); } return; }
  if (e.act === 'shoot') { const go = stage.play(blow, C); fx.aim(a, b); await go; sound('arrow'); await fx.arrow(stage.tip(e.id), b, '#ffa3b1'); return; }
  if (e.act === 'chant') { sound('cri'); fx.wave(a, '#ff6079', 70 * s, 380); await stage.play(blow, C); fx.wave(a, '#ffa3b1', 90 * s, 300); await fx.orb(a, b, '#ffa3b1', { r: 9 }); fx.wave(b, '#ff6079', 60 * s, 360); return; }
  if (e.act === 'hook' || e.act === 'bind') { await stage.play(blow, C); sound('chain'); await fx.chain(stage.tip(e.id), b, s); return; }
  if (type === 'rampant' || type === 'mouchette' || type === 'reliquaire' || type === 'aveugle' || type === 'coulee') sound('leap'); else if (type) sound('heave');
  if (e.act === 'snuff' || type === 'allumeur') thief = e.id;
  await stage.play(blow, C);
  if (type === 'veilleur') fx.crush(b, stage.project(e.to, 0), s);
  if (type === 'ossuaire') { fx.crush(b, stage.project(e.to, 0), s); fx.sparks(b, '#f1e7d0', 16, { s: 1.2 * s, up: 120 }); }
  if (type === 'forgeur') { fx.crush(b, stage.project(e.to, 0), 1.1 * s); fx.sparks(b, '#ff8b3d', 22, { s: 1.2 * s, up: 170 }); sound('anvil'); }
  if (type === 'mineur') sound('anvil');
  if (type === 'couvrefeu') { fx.crush(b, stage.project(e.to, 0), 1.5 * s); fx.cracks(stage.project(e.to, 0), '#ff6079', 90 * s); fx.sigil({ x: b.x, y: b.y - 30 * s }, 'bell', '#ff6079', 1.6 * s); sound('toll', 0); }
  if (type === 'allumeur') { fx.flames(b, 16, 1.2 * s); }
  if (type === 'concierge') { fx.sigil({ x: b.x, y: b.y - 20 * s }, 'key', '#ff6079', 1.3 * s); fx.crush(b, stage.project(e.to, 0), 1.2 * s); }
}
/** Les braises dépensées volent de la lanterne à la réserve du donjon. */
function feed(n) {
  const a = middle($('.lamp .pic')), b = middle($('.dread .drops'));
  // Volée par une Mouchette : la braise passe d'abord par elle.
  if (a && b && thief && stage.units.has(thief)) { const m = chest(thief); thief = null; fx.orb(a, m, '#ff8b3d', { arc: 60, r: 8, ms: 380 }).then(() => fx.orb(m, b, '#ff8b3d', { arc: -40, r: 6, ms: 480 })).then(() => fx.sparks(b, '#a5efdb', 9, { s: 0.5 })); return; }
  if (a && b) for (let i = 0; i < Math.min(n, 4); i++) setTimeout(() => fx.orb(a, b, '#ff8b3d', { arc: -40, r: 7, ms: 620 }).then(() => fx.sparks(b, '#a5efdb', 9, { s: 0.5 })), i * 110);
}
/** Dégâts sans auteur : piège, feu qui couve, nuage, ou sang versé par le héros lui-même. */
function blameless(e, C) { if (seared === e.id) { seared = null; return 'fire'; } if (linked === e.id) { linked = null; return 'steel'; } if (trapped !== null) { trapped = null; return 'steel'; } const u = G()?.combat && unit(G().combat, e.id); return u?.fire || unitOf(e.id, C)?.fire ? 'fire' : e.id[0] === 'h' ? 'dark' : 'brew'; }
async function animate(e, C) {
  const names = { spend: 'spend', ember: 'ember', die: 'die', fall: 'fall', death: 'lost', foes: 'foes', trap: 'trap', guard: 'guard', heal: 'heal', scheme: 'scheme', enter: 'door', round: 'round' };
  if (names[e.t]) sound(names[e.t]);
  if (e.t === 'play') { sound(e.boost ? 'boost' : 'card'); if (fx.calm.matches && !ours(Number(e.id.slice(1)))) float(e.id, `${card(e.card).name}${e.boost ? ', embrasé' : ''}`, 'word'); else if (e.relay) float(e.id, 'Relais !', 'word'); }
  if (e.t === 'play') shady = unitOf(e.id, C)?.cls === 'nyra' ? e.id : null; // ses cartes de déplacement la font passer par l'ombre
  if (e.t === 'play' && stage.mode === 'board') await throwCard(e, card(e.card), C);
  if (e.t === 'haunt' && stage.mode === 'board') return hauntCard(e);
  if (e.t === 'ward') { toast(`${e.name} était encore avec vous. Personne ne tombe.`); sound('heal'); if (stage.mode === 'board') { const p = chest(e.id), s = scaleOf(e.id); float(e.id, 'Veillée', 'good'); fx.pillar(stage.project(e.id, 0), '#fff1d6', 260 * s, 900); fx.sigil({ x: p.x, y: p.y - 34 * s }, 'candle', '#fff1d6', 1.6 * s); fx.motes(p, '#fff1d6', 26, 1.3 * s); setHp(e.id, 1); return wait((fx.calm.matches ? 60 : 620) * stage.pace); } }
  if (e.t === 'spend') feed(e.n);
  if (e.t === 'foes') { foeStyle = 'claw'; banner('Le donjon frappe', 'foe'); }
  if (MOMENTS[e.t]) { const go = MOMENTS[e.t](e, C); if (go) await go; }
  if (e.t === 'round' || e.t === 'play') { foeStyle = 'claw'; thief = null; }
  if (e.t === 'trap') trapped = e.c;
  if (e.t === 'strike' && stage.mode === 'board') return foeStrike(e, C);
  if (e.t === 'sear') { seared = e.id; if (stage.mode === 'board') { fx.flames(stage.project(e.id, 0.05), 16, scaleOf(e.id)); sound('sear'); } }
  if (e.t === 'tied') { linked = e.to; if (stage.mode === 'board') { sound('chain'); await fx.chain(chest(e.id), chest(e.to), scaleOf(e.to)); } }
  if (e.t === 'bind') { sound('chain'); float(e.to[0], 'Enchaîné', 'dmg'); }
  if (e.t === 'stoke' && stage.mode === 'board') { const d = middle($('.dread .drops')), a = chest(e.id); sound('ember'); if (d) await fx.orb(d, a, '#a5efdb', { arc: 40, r: 8, ms: 460 }); fx.sigil(a, 'burst', '#ff8b3d', 1.2 * scaleOf(e.id)); float(e.id, 'Ombre consumée', 'word'); }
  if (e.t === 'post' && stage.mode === 'board') {
    const p = stage.project(e.c, 1.4), s = scaleOf(e.c); sound(e.on ? 'ember' : 'snuff'); fx.pace = stage.pace;
    if (e.on) { const l = middle($('.lamp .pic')); if (l) await fx.orb(l, p, '#ff8b3d', { arc: 40, r: 8, ms: 420 }); fx.flames(p, 18, 1.2 * s); fx.sparks(p, '#fff1d6', 14, { s, up: 80 }); } else { fx.smoke(p, '#8d8470', s); fx.wave(p, '#6c93bd', 80 * s, 420); }
  }
  if (e.t === 'slam' && unitOf(e.id, C)?.type === 'allumeur' && stage.mode === 'board') { // la perche balaie la croix
    foeStyle = 'fire'; fx.pace = stage.pace; await stage.gesture(e.id, 'hit'); sound('sweep'); const s = scaleOf(e.id); stage.play(e, C);
    e.cells.forEach((c, i) => setTimeout(() => { const q = stage.project(c, 0.05); fx.flames(q, 9, s); if (i % 3 === 0) fx.cracks(q, '#ff8b3d', 44 * s); }, fx.calm.matches ? 0 : i * 24 * stage.pace));
    return wait((fx.calm.matches ? 60 : 620) * stage.pace);
  }
  if (stage.mode === 'board' && SUN[e.t]) { const go = await SUN[e.t](e, C); await stage.play(e, C); return go; }
  if (e.t === 'slam' && e.ring && stage.mode === 'board') { // la cloche du Couvre-feu : trois ondes, et le fer tombe sur les cases marquées
    foeStyle = 'crush'; fx.pace = stage.pace; const s = scaleOf(e.id), p = chest(e.id), cells = e.cells.filter((c) => !G()?.combat?.walls.includes(c)); await stage.gesture(e.id, 'hit'); sound('toll', 1); sound('slam'); stage.play(e, C);
    fx.sigil({ x: p.x, y: p.y - 60 * s }, 'bell', '#ff6079', 2.6 * s); for (let i = 0; i < 3; i++) fx.wave(stage.project(e.id, 0), i ? '#ff6079' : '#f1e7d0', (e.ring === 'near' ? 190 : 420 + i * 120) * s, 620 + i * 140);
    cells.forEach((c, i) => setTimeout(() => { const q = stage.project(c, 0); fx.cracks(q, '#ff6079', 42 * s); if (i % 3 === 0) fx.sparks(q, '#a99c80', 7, { s: 0.8 * s, up: 150, wide: Math.PI, from: -Math.PI / 2 }); }, fx.calm.matches ? 0 : 120 + i * 11));
    return wait((fx.calm.matches ? 60 : 620) * stage.pace);
  }
  if (e.t === 'slam' && e.id && stage.mode === 'board') { const go = stage.gesture(e.id, 'hit'); if (!fx.calm.matches) await go; }
  if (e.t === 'slam' && stage.mode === 'board') { foeStyle = 'crush'; fx.pace = stage.pace; setTimeout(() => sound('slam'), fx.calm.matches ? 0 : 210 * stage.pace); const s = scaleOf(e.id), cells = e.cells.filter((c) => !G()?.combat?.walls.includes(c)); await Promise.race([Promise.all(cells.map((c, i) => fx.keyfall(stage.project(c, 0), 0.75 * s, i * 28))), wait(900)]); }
  if (e.t === 'song' && stage.mode === 'board') {
    await stage.gesture(e.id, 'far');
    const s = scaleOf(e.id), p = chest(e.id); sound(e.song); foeStyle = e.song === 'grondement' ? 'crush' : 'quarrel'; fx.pace = stage.pace; float(e.id, SONGS[e.song].name, 'dmg');
    for (let i = 0; i < 3; i++) setTimeout(() => fx.wave(p, '#ff6079', (e.song === 'cri' ? 190 + i * 130 : 110 + i * 45) * s, 620), i * 130);
    if (e.song === 'grondement') { stage.play({ t: 'slam', cells: e.cells }, C); e.cells.forEach((c, i) => setTimeout(() => { const q = stage.project(c, 0); fx.cracks(q, '#ff6079', 46 * s); if (i % 2) fx.sparks(q, '#a99c80', 6, { s: 0.7 * s, up: 130, wide: Math.PI, from: -Math.PI / 2 }); }, 160 + i * 14)); }
    if (e.song === 'cri') for (const id of e.to) fx.bolt(p, chest(id), '#ffa3b1', 420);
    if (e.song === 'appel') { fx.sigil({ x: p.x, y: p.y - 30 * s }, 'bell', '#ff6079', 1.5 * s); fx.smoke(p, '#b184c2', s); }
    return wait((fx.calm.matches ? 60 : 620) * stage.pace);
  }
  if (e.t === 'gate' && stage.mode === 'board') { sound('heave'); float(e.id, e.done < e.need ? `Herse ${e.done}/${e.need}` : 'Ouverte !', 'good'); fx.sparks(chest(e.id), '#a99c80', 10, { s: scaleOf(e.id), up: 110 }); if (e.done >= e.need) toast('La herse est levée. Sortez.'); }
  if (e.t === 'hush') { stage.voice(e.id, false); sound('choke'); const s = scaleOf(e.id), p = chest(e.id); fx.pace = stage.pace; fx.cut(p, '#fff6dc', -0.5); fx.sigil({ x: p.x, y: p.y - 30 * s }, 'wind', '#f1e7d0', 1.3 * s); fx.sparks(p, '#fffaf0', 22, { s: 1.3 * s }); float(e.id, 'Chant brisé', 'good'); return wait((fx.calm.matches ? 60 : 380) * stage.pace); }
  if (e.id && stage.mode === 'board' && stage.units.has(e.id)) {
    const s = scaleOf(e.id), p = chest(e.id);
    if (e.t === 'hit') { if (e.n && e.by && stage.units.has(e.by)) { const o = chest(e.by); fx.burst(p, e.by[0] === 'h' ? '#f1e7d0' : '#ff6079', Math.atan2(p.y - o.y, p.x - o.x), s * Math.min(1.5, 0.6 + e.n * 0.07) * (e.by[0] === 'h' ? force : 1)); } if (e.n) fx.impact(!e.by ? blameless(e, C) : e.by[0] === 'h' ? style : foeStyle, p, e.n, e.by?.[0] === 'h' ? s * force : s); else fx.sigil(p, 'shield', '#f1e7d0', s); if (e.plate) fx.sparks(p, '#fffaf0', 18, { s, up: 90 }); }
    if (e.t === 'guard') fx.sigil(p, 'shield', '#a5efdb', s);
    if (e.t === 'heal' || e.t === 'lift') fx.motes(p, '#c9f5e9', 18, s);
    if (e.t === 'burn') fx.flames(stage.project(e.id, 0.1), 12, s);
    if (e.t === 'die') fx.smoke(p, '#58b09c', s);
  }
  if (e.t === 'move' && shady === e.id && !e.forced) { e.shade = true; sound('slip'); setTimeout(() => stage.units.has(e.id) && fx.eyes(chest(e.id), 1.2 * scaleOf(e.id), '#a5efdb'), (700 + e.path.length * 75) * stage.pace); } else if (e.t === 'move') sound('step');
  if (e.t === 'hit') { sound(e.n ? 'hit' : 'block', e); if (e.plate) sound('plate'); float(e.id, e.n ? `−${e.n}` : 'Paré', e.n ? 'dmg' : 'word'); setHp(e.id, e.hp); }
  if (e.t === 'heal') { float(e.id, `+${e.n}`, 'good'); setHp(e.id, e.hp); }
  if (e.t === 'guard') { float(e.id, `+${e.n} Garde`, 'word'); addGuard(e.id, e.n); }
  if (e.t === 'die' || e.t === 'gone') row(e.id)?.classList.add('dead');
  if (e.t === 'note') float(e.id, e.text, 'word');
  if (e.t === 'dark') float(e.id, 'Obscurité', 'dmg');
  if (e.t === 'spawn') { sound('door'); const up = stage.play(e, C); if (stage.mode === 'board' && stage.units.has(e.id)) { const p = chest(e.id), s = scaleOf(e.id); fx.smoke(stage.project(e.id, 0.2), '#58b09c', 1.1 * s); setTimeout(() => stage.units.has(e.id) && fx.eyes(p, 1.3 * s), 260); } return up; }
  if (e.t === 'dark' && stage.mode === 'board') fx.smoke(chest(e.id), '#ff6079', scaleOf(e.id));
  if (e.t === 'phase' && (fx.calm.matches || document.hidden)) toast(e.text, 'bad');
  if (e.t === 'scheme') scenes.push({ kind: 'tale', dark: true, title: SCHEMES[e.id].name, text: `Le donjon dépense ${e.cost ?? SCHEMES[e.id].cost} ombres. ${SCHEMES[e.id].text}${e.wrath ? ' Le gardien de l’étage gagne 3 % de vie.' : ''}` });
  if (e.t === 'fall') toast(`${first(nameOf(e.id))} est à terre.`, 'bad');
  if (e.t === 'end' && !levels.music) sound(e.won ? 'won' : 'lost'); // avec la musique, le morceau de fin suffit
  await stage.play(e, C);
}
/** Les grands moments : chacun se voit de loin, sans attendre la lecture d'un message. */
const MOMENTS = {
  enter: () => portal(),
  round(e) { if (e.n > 1) banner(`Manche ${e.n}`, 'turn', 900); },
  ember(e) { const b = middle($('.lamp .pic')), a = heart(); if (!b) return; fx.pace = stage.pace; for (let i = 0; i < Math.min(6, e.n + 1); i++) setTimeout(() => fx.orb({ x: a.x + (i - 2) * 26, y: a.y + (i % 2) * 24 }, b, '#ff8b3d', { arc: 70 + i * 16, r: 7, ms: 620 }), i * 70); setTimeout(() => { fx.flames({ x: b.x, y: b.y + 12 }, 20, 1.1); fx.sparks(b, '#ffe2b0', 16, { s: 0.8, up: 60 }); }, 700 * stage.pace); },
  lantern(e) { if (stage.mode !== 'board') return; const on = G()?.combat?.lantern?.on, b = chest(e.id), s = scaleOf(e.id); sound('ember'); fx.pace = stage.pace; if (on && on !== e.id && stage.units.has(on)) fx.orb(chest(on), b, '#ff8b3d', { arc: 90 * s, r: 12, ms: 460 }).then(() => fx.flames(stage.project(e.id, 0.2), 16, s)); else { fx.wave(stage.project(e.id, 0), '#ff8b3d', 110 * s, 560); fx.flames(stage.project(e.id, 0.2), 16, s); } },
  lift(e) { if (stage.mode === 'board') { fx.pillar(stage.project(e.id, 0), '#fff1d6', 250 * scaleOf(e.id), 900); fx.wave(stage.project(e.id, 0), '#a5efdb', 110 * scaleOf(e.id), 620); } },
  fall(e) { if (stage.mode !== 'board') return; const p = chest(e.id), f = stage.project(e.id, 0), s = scaleOf(e.id); fx.pace = stage.pace; stage.shake = 0.8; fx.choke('#8f1f35', 1200); fx.cracks(f, '#ff6079', 120 * s); fx.smoke(p, '#8d8470', 1.2 * s); fx.sigil({ x: p.x, y: p.y - 30 * s }, 'wound', '#ff6079', 1.7 * s); },
  death(e) { const n = esc(first(nameOf(e.id))); banner(`${n} reste en bas`, 'lost', 1900); fx.pace = 1; fx.choke('#0b0a0d', 1900, 1); if (stage.mode === 'board' && stage.units.has(e.id)) { const p = chest(e.id), s = scaleOf(e.id); fx.sigil({ x: p.x, y: p.y - 40 * s }, 'skull', '#f1e7d0', 2.2 * s); fx.smoke(p, '#8d8470', 1.6 * s); } return wait(fx.calm.matches ? 60 : 900); },
  die(e, C) { // un gardien ne s'efface pas comme les autres
    const u = unitOf(e.id, C) ?? unitOf(e.id); if (stage.mode !== 'board' || !FOES[u?.type]?.boss) return; const p = chest(e.id), f = stage.project(e.id, 0), s = scaleOf(e.id); sound('boom'); sound('toll', 0); fx.pace = 1; stage.shake = 1.4; fx.flash('#fff3dc', 0.7, 520); fx.daybreak(p, 1500); fx.cracks(f, '#f1e7d0', 210 * s); for (const d of [0, 1, 2]) fx.wave(f, d ? '#f1e7d0' : '#ff6079', (150 + d * 130) * s, 700 + d * 200); fx.smoke(p, '#8d8470', 2 * s); fx.sparks(p, '#fff1d6', 50, { s: 2.4, up: 120, ms: 1000 }); return wait(fx.calm.matches ? 60 : 760); },
  phase(e, C) { const b = (C ?? G()?.combat)?.units.find((u) => FOES[u.type]?.boss && stage.units.has(u.id)); banner(esc(e.text), 'phase', 3400, b ? `f-${b.type}` : ''); sound('toll', 1); fx.pace = 1; stage.shake = 1; fx.choke('#8f1f35', 1500); if (b && stage.mode === 'board') { const p = chest(b.id), f = stage.project(b.id, 0), s = scaleOf(b.id); fx.eyes(p, 2 * s); fx.cracks(f, '#ff6079', 170 * s); for (const d of [0, 1, 2]) fx.wave(f, '#ff6079', (140 + d * 120) * s, 640 + d * 170); fx.smoke(p, '#ff6079', 1.6 * s); } return wait(fx.calm.matches ? 60 : 1300); },
  over(e) { if (e.how !== 'won' || stage.mode !== 'board') return; fx.pace = 1; stage.flicker = 1.8; const boss = G()?.combat?.kind === 'boss', out = G()?.combat?.kind === 'ascent'; banner(out ? 'Vous passez la herse' : boss ? 'La voie est libre' : 'Plus rien ne bouge', 'won', 1500); sound('rally'); for (const id of stage.units.keys()) if (id[0] === 'h') { const s = scaleOf(id); fx.wave(stage.project(id, 0), '#ffb367', 120 * s, 760); fx.motes(chest(id), '#fff1d6', 16, 1.2 * s); } },
  scheme(e) { const all = e.id === 'froid' || e.id === 'fievre'; if (all) setTimeout(() => G()?.heroes.forEach((h, i) => { const p = middle($(`.party [data-hero="${i}"] .bust`)); jolt(`h${i}`, 'struck'); if (p) { fx.smoke(p, e.id === 'froid' ? '#a5efdb' : '#ff6079', 0.8); fx.sparks(p, e.id === 'froid' ? '#a5efdb' : '#ff6079', 14, { s: 0.8 }); } }), 620); if (e.id === 'faim') setTimeout(() => { const p = middle($('.lamp .pic')); if (p) { fx.smoke(p, '#8d8470', 0.9); sound('snuff'); } }, 620);
    const a = middle($('.dread .drops')), b = heart(); fx.pace = 1; fx.choke('#1f5a4c', 1500, 0.9); if (a) for (let i = 0; i < 6; i++) setTimeout(() => fx.orb(a, b, '#a5efdb', { arc: 40 - i * 26, r: 9, ms: 520 }), i * 70); for (let i = 0; i < 9; i++) setTimeout(() => fx.eyes({ x: innerWidth * (0.08 + Math.random() * 0.84), y: innerHeight * (0.15 + Math.random() * 0.7) }, 0.7 + Math.random() * 1.3, '#a5efdb'), 250 + i * 60); return wait(fx.calm.matches ? 0 : 820); },
  camp(e) {
    const p = middle($('.panel .lead .pic')) ?? heart(), to = middle($(`.party [data-hero="${e.h}"] .bust`)); fx.pace = 1;
    if (e.what === 'rest') { sound('heal'); fx.flames({ x: p.x, y: p.y + 30 }, 20, 1.6); fx.motes(p, '#c9f5e9', 24, 1.5); } else if (e.what === 'hone') { sound('anvil'); for (const i of [0, 1, 2]) setTimeout(() => { fx.sparks(p, i % 2 ? '#fff1d6' : '#ff8b3d', 24, { s: 1.5, up: 90 }); fx.slash(p, '#fff1d6', 1.5, -0.5 + i * 0.5); }, i * 170); } else if (e.what === 'forget') { sound('sear'); fx.flames({ x: p.x, y: p.y + 40 }, 30, 2); fx.smoke({ x: p.x, y: p.y - 20 }, '#8d8470', 1.5); } else if (e.what === 'watch') { sound('hush'); for (let i = 0; i < 6; i++) setTimeout(() => fx.eyes({ x: p.x + (i - 2.5) * 46, y: p.y - 30 + (i % 2) * 50 }, 1.1, '#a5efdb'), i * 80); } else return;
    if (to) fx.orb(p, to, '#ffcf8f', { arc: 60, r: 7, ms: 520 }); return wait(fx.calm.matches ? 0 : 560);
  },
};
/** Le lit du soleil : parler aux morts, les voir se lever ou se taire, et le fer qui gagne ou recule. */
const sunAt = () => { const c = G()?.combat?.sun; return c === undefined ? null : stage.project(c, 0.5); };
const SUN = {
  async call(e) { const a = chest(e.id), b = chest(e.to), s = scaleOf(e.to); sound('call'); fx.pace = stage.pace; for (let i = 0; i < 3; i++) setTimeout(() => fx.orb({ x: a.x, y: a.y - 20 * s }, { x: b.x, y: b.y - 20 * s }, '#fff1d6', { r: 5, arc: 30 + i * 16, ms: 420 }), i * 90); float(e.to, e.n < e.need ? `${e.n} sur ${e.need}` : 'Il se lève', 'good'); return wait((fx.calm.matches ? 60 : 480) * stage.pace); },
  async rally(e) {
    const s = scaleOf(e.id), foot = stage.project(e.id, 0), sun = sunAt(); sound('rally'); fx.pace = stage.pace;
    if (e.ember) { const l = middle($('.lamp .pic')); if (l) await fx.orb(l, chest(e.id), '#ff8b3d', { arc: 60, r: 9, ms: 420 }); }
    if (sun) fx.bolt(sun, chest(e.id), '#ffb367', 520); fx.beam(foot, '#ffb367', 1000); fx.motes(chest(e.id), '#fff1d6', 26, 1.4 * s); if (sun) { fx.wave(sun, '#ff8b3d', (150 + e.day * 70) * s, 900); fx.sparks(sun, '#ffb367', 26, { s: 1.4 * s, up: 130, ms: 800 }); }
    float(e.id, 'Rallié', 'good'); if (e.day >= 4) { toast('Les quatre sont debout. Il fait jour.'); if (!fx.calm.matches && sun) fx.daybreak(sun); } return wait((fx.calm.matches ? 60 : 420) * stage.pace);
  },
  async recall(e) { const d = middle($('.dread .drops')), p = chest(e.id); sound('toll', 0); if (d) for (let i = 0; i < 4; i++) setTimeout(() => fx.orb(d, p, '#e6a9ad', { arc: 50 - i * 30, r: 7, ms: 560 }), i * 80); fx.sigil({ x: p.x, y: p.y - 30 * scaleOf(e.id) }, 'bell', '#ff6079', 1.5 * scaleOf(e.id)); float(e.id, 'Rappelé', 'dmg'); return wait((fx.calm.matches ? 60 : 560) * stage.pace); },
  async lose(e) { const s = scaleOf(e.id), p = chest(e.id); sound(e.to === 'foe' ? 'fall' : 'snuff'); fx.smoke(p, e.to === 'foe' ? '#ff6079' : '#8d8470', 1.3 * s); if (e.to === 'foe') setTimeout(() => stage.units.has(e.id) && fx.eyes(chest(e.id), 1.5 * s), 380); float(e.id, e.to === 'foe' ? 'Il se retourne' : 'Il se tait', 'dmg'); },
  async kneel(e) { const p = chest(e.id), s = scaleOf(e.id); sound('die'); fx.smoke(p, '#c98f93', s); fx.motes(p, '#fff1d6', 14, s); float(e.id, 'À genoux', 'word'); },
  async veil() { const l = middle($('.lamp .pic')); sound('iron'); if (!fx.calm.matches) { fx.lid(); await wait(620 * stage.pace); } if (l) fx.smoke(l, '#8d8470', 1); },
  async shine(e) { const a = sunAt(), b = chest(e.id), s = scaleOf(e.id); sound('beam'); foeStyle = 'fire'; if (a) for (let i = 0; i < 4; i++) fx.bolt(a, { x: b.x + (i - 1.5) * 18 * s, y: b.y }, i % 2 ? '#ffb367' : '#fff1d6', 420 + i * 60); fx.flames(stage.project(e.id, 0.1), 22, 1.6 * s); float(e.id, 'Plein jour', 'good'); return wait((fx.calm.matches ? 60 : 360) * stage.pace); },
};
const nameOf = (id) => { const u = G()?.combat && unit(G().combat, id); return id[0] === 'h' ? G().heroes[+id.slice(1)].name : u?.hidden ? 'Silhouette' : u?.side === 'soul' ? first(u.soul.name) : u?.soul ? `Revenant de ${first(u.soul.name)}` : FOES[u?.type]?.name ?? ''; };

// --- Petits messages ---------------------------------------------------------------------
function toast(text, cls = '') { const d = document.createElement('div'); d.className = `toast ${cls}`; d.textContent = text; $('#toasts').append(d); setTimeout(() => d.remove(), 4200); while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove(); }
function float(id, text, cls) { const d = document.createElement('div'), p = stage.project(id, stage.height(id) + 0.1); d.className = `float ${cls}`; d.textContent = text; d.style.left = `${p.x}px`; d.style.top = `${p.y}px`; tags.append(d); setTimeout(() => d.remove(), 1100); }
/** Le portrait d'une unité : héros à gauche, ennemi à droite. */
const row = (id) => $(id[0] === 'h' ? `.party [data-hero="${id.slice(1)}"]` : `.foes [data-foe="${id}"]`, app);
function jolt(id, cls) { const r = row(id); if (!r) return; r.classList.remove('struck', 'shielded'); void r.offsetWidth; r.classList.add(cls); }
function addGuard(id, n) { const g = row(id)?.querySelector('.gd'), b = g?.querySelector('b'); if (!b) return; b.textContent = Math.max(0, +b.textContent + n); g.classList.toggle('none', !+b.textContent); jolt(id, 'shielded'); }
function setHp(id, hp) { const r = row(id), u = unitOf(id), now = r?.querySelector('.hp em'), line = r?.querySelector('.hp i'); if (now) { const old = parseInt(now.textContent, 10); now.firstChild.textContent = hp; line.style.width = `${(100 * hp) / (u?.max ?? r.max ?? hp)}%`; r.querySelector('.loss')?.remove(); if (hp < old) jolt(id, 'struck'); } const t = $(`[data-foot="${id}"]`, tags); if (!t) return; $('b', t) && ($('b', t).textContent = hp); const bar = $('i', t); if (bar) bar.style.width = `${(100 * hp) / t.dataset.max}%`; }
function bubble(by, text) { const row = $(`[data-seat="${by}"]`, app); sound('alert'); if (!row) return toast(`${M?.seats[by]?.name} : ${text}`); const r = row.getBoundingClientRect(), d = document.createElement('div'); d.className = 'bubble'; d.textContent = text; d.style.left = `${Math.min(innerWidth - 170, r.left + 20)}px`; d.style.top = `${r.bottom - 6}px`; document.body.append(d); setTimeout(() => d.remove(), 3200); }
function ping(by, cell) { if (stage.mode !== 'board') return; const p = stage.project(cell, 0), d = document.createElement('div'); d.className = 'ping'; d.textContent = M?.seats[by]?.name ?? ''; d.style.left = `${p.x}px`; d.style.top = `${p.y}px`; tags.append(d); sound('tap'); setTimeout(() => d.remove(), 1600); }

// --- Images ----
const pic = (name, cls = '') => `<img class="pic ${cls}" src="art/${name}.webp" alt="" decoding="sync">`;
const ROOM_PIC = { entree: 'x-entree', combat: 's-renfort', elite: 's-mue', brasero: 'x-brasero', coffre: 'x-coffre', bivouac: 'x-bivouac', gardien: 'x-gardien', precedent: 'x-precedent' };
const roomPic = (t) => (t === 'gardien' && G()?.depth > 1 ? ['x-choeur', 'x-allumeur', 'x-couvrefeu'][G().depth - 2] : ROOM_PIC[t]);
/** Illustration d'un récit, retrouvée par son titre. */
const schemePic = (k) => SCHEMES[k].art ?? `s-${k}`;
const TALE_PIC = { 'Un pas familier': 'x-revenant', Debout: 'x-revenant', 'La veillée': 'x-veillee', Brasero: 'x-brasero', 'Double fond': 'x-coffre', 'La Concierge': 'x-gardien', 'Le Chœur': 'x-choeur', 'La Nef inverse': 'x-nef', 'L’Allumeur': 'x-allumeur', 'La Forge du couchant': 'x-forge', 'La Remontée': 'x-remontee', 'Le Couvre-feu': 'x-couvrefeu', 'Le lit du soleil': 'x-lit', ...Object.fromEntries([...Object.entries(SCHEMES).map(([k, s]) => [s.name, schemePic(k)]), ...Object.entries(EVENTS).map(([k, e]) => [e.name, `e-${k}`])]) };
const shadeLead = (name, html) => `<div class="lead body">${pic(name, 'shade')}<div>${html}</div></div>`;
const lead = (name, html) => `<div class="lead">${name ? pic(name) : ''}<div>${html}</div></div>`;

// --- Cartes ---------------------------------------------------------------------------------
/** Couleur de chaque rareté, la même que dans style.css (`--rar`). */
const HUE = { commune: '#f6f4ee', rare: '#4d9bff', epique: '#b366ff', legendaire: '#ff9422', maudite: '#ff6079' };
const RAR = { base: 'de départ', commune: 'commune', rare: 'rare', epique: 'épique', legendaire: 'légendaire', maudite: 'maudite', wound: 'blessure' };
function cardText(ref) { const K = card(ref), line = (k, n) => (K[k] ? `<span class="l ${k}">${icon(n.icon)}<span><b>${n.name} :</b> ${strong(fill(ref, K[k]))}</span></span>` : ''); return `<span class="t">${strong(fill(ref, K.text))}</span>${Object.entries(LINES).map(([k, n]) => line(k, n)).join('')}`; }
/** Les chiffres d'une carte se lisent en premier. */
const strong = (t) => esc(t).replace(/[+−]?\d+/g, '<b class="num">$&</b>');
function cardHtml(ref, { tag = 'button', attrs = '', cls = '', from = '' } = {}) {
  const K = card(ref);
  return `<${tag} class="card ${K.rar} ${cls}" data-ref="${ref}" ${attrs} ${tag === 'button' ? 'type="button"' : ''}><span class="cost">${K.dead ? '✕' : K.cost}</span>${pic(K.id, 'art')}<span class="n">${esc(K.name)}${ref.endsWith('+') ? '<em>+</em>' : ''}</span><span class="d">${cardText(ref)}</span>${from ? `<span class="from">de ${esc(from)}</span>` : ''}${['base', 'wound'].includes(K.rar) ? '' : `<span class="rar">${RAR[K.rar]}</span>`}</${tag}>`;
}

// --- Accueil -----------------------------------------------------------------------------------
function home(msg = '') {
  document.body.className = 'home'; tags.innerHTML = over.innerHTML = '';
  horizon.slide(0); looked = ''; look = null; stage.home(); stage.asleep = true; horizon.show({ crowd: ['vesper', 'brom', 'nyra', 'seraphine', 'aldric', 'ezekiel', 'silas', 'morrigan'].map((cls) => ({ cls })), high: reg.dawns ? 1 : 0 }); ambience(1, 'accueil');
  const saved = savedGame(), code = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, '');
  const gate = (v, art, title, small, cls = '') => `<button class="gate ${cls}" name="go" value="${v}">${pic(art)}<span class="say"><b>${title}</b><small>${small}</small></span></button>`;
  const gates = code ? [gate('join', 'x-entree', `Rejoindre la table ${esc(code)}`, 'On t’attend en haut de l’escalier', 'main'), `<input type="hidden" name="code" value="${esc(code)}"><button name="go" value="other" class="quiet" formnovalidate>Autre chose</button>`]
    : [saved && gate('resume', 'x-bivouac', 'Reprendre l’expédition', esc(saved.heroes.map(first).join(', ')), 'main'), gate('create', 'x-entree', 'Ouvrir une table', 'Invite jusqu’à trois amis', saved ? '' : 'main'),
      `<div class="gate join">${pic('x-remontee')}<span class="say"><b>Rejoindre des amis</b><span class="code-in"><input name="code" aria-label="Code de la table" placeholder="Code" maxlength="5" autocapitalize="characters" autocomplete="off"><button name="go" value="join">Entrer</button></span></span></div>`, gate('solo', 'x-veillee', 'Partir seul', 'Avec deux héros')].filter(Boolean);
  app.innerHTML = `<section class="poster ${code ? 'invited' : ''}"><header><h1 aria-label="Vêpre">${[...'Vêpre'].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c}</span>`).join('')}</h1><p class="sub">La ${reg.count ? `${nth(reg.count + 1)} ` : ''}dernière expédition</p></header>
    <form id="door"><div class="pledge"><p class="pitch">Le soleil s’est enfoncé sous terre et il fait nuit partout. Quatre volontaires au plus descendent le chercher, avec une lanterne et dix braises.</p><label>Ton nom<input name="name" maxlength="16" autocomplete="nickname" required value="${esc(local.get('vp-name') ?? '')}"></label>
      <p class="foot"><button type="button" class="link" data-do="registry">Le Registre${reg.count ? ` <small>${reg.count}</small>` : ''}</button><button type="button" class="link" data-do="rules">Les règles</button><button type="button" class="link" data-do="sound">Le son</button></p>${msg ? `<p class="msg" role="alert">${esc(msg)}</p>` : ''}</div>
      <div class="gates" style="--n:${code ? 1 : gates.length}">${gates.join('')}</div></form></section>`;
  frame();
}
app.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target, ev.submitter), name = String(f.get('name') ?? '').trim(), go = f.get('go') ?? 'create', code = String(f.get('code') ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (go === 'other') { history.replaceState(null, '', location.pathname); return home(); }
  local.set('vp-name', name);
  if (go === 'solo') return net.solo(name);
  if (go === 'join' && code.length !== 5) return toast('Un code de table compte 5 lettres.', 'bad');
  for (const b of ev.target.elements) b.disabled = true;
  ($('b', ev.submitter) ?? ev.submitter).textContent = go === 'create' ? 'Ouverture…' : 'Connexion…';
  try { if (go === 'create') await net.create(name); else await net.enter(go === 'resume' ? savedGame().code : code, name); } catch (e) { home(e.message); }
});

// --- Salon ----------------------------------------------------------------------------------------
let look = null, looked = ''; // héros regardé au salon
const ROLE = { Encaisser: 'shield', Frapper: 'blade', Contrôler: 'hook', Soutenir: 'candle' };
/** Regarder un héros. À plusieurs, les autres voient lequel te fait envie. */
function gaze(cls) {
  if (!HEROES[cls] || look === cls) return;
  look = cls; sound('step'); const me = M.seats[M.me], free = !M.seats.some((s) => s.locks.includes(cls));
  if (M.seats.length > 1 && !M.duel && me.want !== (free ? cls : null)) net.send({ t: 'want', cls: free ? cls : null });
  lobby();
}
function lobby() {
  document.body.className = 'lobby'; tags.innerHTML = '';
  const me = M.seats[M.me], alone = M.seats.length === 1, ready = alone ? me.locks.length === 2 : M.seats.every((s) => s.locks.length), all = Object.keys(HEROES);
  if (!HEROES[look]) look = me.locks[0] ?? all.find((c) => !M.seats.some((s) => s.locks.includes(c)));
  ambience(1, 'accueil'); stage.home(); stage.asleep = true;
  const cls = look, H = HEROES[cls], owner = (c) => M.seats.find((s) => s.locks.includes(c)), by = owner(cls), mine = me.locks.includes(cls), fans = (c) => M.seats.filter((s) => s !== me && s.want === c), kit = !!by?.packs?.[cls], key = cls, fresh = looked !== key, had = document.activeElement?.dataset?.look; looked = key;
  const act = mine ? `<button data-free="${cls}">Libérer</button>` : by ? `<button class="main" data-lock="${cls}" ${!by.online || me.lost.includes(cls) ? 'disabled' : ''} title="Pierre, feuille, ciseaux : le gagnant part avec ${esc(H.name)}">${me.lost.includes(cls) ? 'Duel perdu' : `Défier ${esc(by.name)}`}</button>` : `<button class="main big" data-lock="${cls}" ${alone && me.locks.length > 1 ? 'disabled' : ''}>Choisir ${esc(H.name)}</button>`;
  const state = by ? '' : fans(cls).length ? `${fans(cls).map((s) => esc(s.name)).join(' et ')} ${fans(cls).length > 1 ? 'hésitent' : 'hésite'} aussi.` : alone && me.locks.length > 1 ? 'Tu as tes deux héros. Libères-en un pour changer.' : '';
  const kits = mine ? `<div class="kit" role="group" aria-label="Deck de départ">${reg.packs.includes(cls) ? `<button data-kit="${cls}" data-v="" aria-pressed="${!me.packs?.[cls]}">Deck habituel</button><button data-kit="${cls}" data-v="1" aria-pressed="${!!me.packs?.[cls]}">${PACKS[cls].name}</button>` : `<button class="quiet" data-tab="packs">Un autre deck <small>${reg.vestiges} vestiges</small></button>`}</div>` : '';
  const niches = all.map((c) => { const o = owner(c), my = me.locks.includes(c); return `<button class="niche ${c === cls ? 'on' : ''} ${my ? 'mine' : o ? 'taken' : ''}" data-look="${c}" aria-pressed="${c === cls}" aria-label="${esc(HEROES[c].name)}${o ? `, avec ${esc(o.name)}` : ''}">${pic(`h-${c}`)}<b>${esc(HEROES[c].name)}</b>${o ? `<span class="with">${my ? 'avec toi' : esc(o.name)}</span>` : fans(c).length ? `<span class="with maybe">${fans(c).map((s) => esc(s.name)).join(', ')} ?</span>` : ''}</button>`; }).join('');
  const ask = alone ? (me.locks.length === 1 ? 'Encore un héros' : me.locks.length ? 'Tout est prêt' : net.solitary ? 'Choisis deux héros' : 'Invite des amis, ou choisis deux héros') : me.locks.length ? (ready ? 'Tout est prêt' : 'Les autres choisissent') : 'Qui descend ?';
  app.innerHTML = `<header class="bar"><strong class="logo">Vêpre</strong>${net.solitary ? '<span>Partie en solitaire</span>' : `<span class="code"><i>Table</i> <b>${M.code}</b></span><button data-do="copy">Copier le lien</button>`}<span class="grow"></span><button data-do="registry">Le Registre</button><button data-do="menu">Menu</button></header>
    <section class="hall hero ${fresh ? 'new' : ''} ${mine ? 'mine' : by ? 'taken' : ''}">
      <h2 class="ask">${ask}</h2>
      <div class="who"><h3 aria-label="${esc(H.name)}">${[...H.name].map((l, i) => `<span style="--i:${i}" aria-hidden="true">${l}</span>`).join('')}</h3><p class="ti">${esc(H.title)}</p><p class="li">${esc(H.line)}</p></div>
      <div class="figure">${pic(`f-${cls}`)}</div>
      <div class="how"><ul class="ro"><li><b>${H.hp}</b> vie</li>${H.roles.map((r) => `<li>${icon(ROLE[r])}${r}</li>`).join('')}</ul><p class="po"><b>${H.power}</b>${esc(H.powerText)}</p>
        <button class="fan-deck" data-deck="${cls}" aria-label="Voir le deck de ${esc(H.name)}">${[...new Set(starter(cls, kit))].filter((c) => !['frapper', 'parer'].includes(c)).map((c) => pic(c)).join('')}<span>Son deck</span></button>
        <div class="row">${act}${kits}</div><p class="state">${state}</p></div>
      <nav class="niches" aria-label="Les huit héros">${niches}</nav></section>
    <section class="below">${M.seats.some((s) => s.graves) ? `<p class="voices">${icon('lantern')}${plural(M.seats.reduce((n, s) => n + (s.graves ?? 0), 0), 'mort')} dans vos Registres. En bas, vous entendrez une voix connue.</p>` : ''}${dusk()}</section>
    <footer class="crew"><ul>${M.seats.map((s, i) => `<li data-seat="${i}" class="${s.online ? '' : 'off'}">${s.locks.map((c) => pic(`h-${c}`)).join('') || '<i class="blank">?</i>'}<div><b>${esc(s.name)}</b>${s.host && !alone ? ' <small>hôte</small>' : ''}<span>${s.locks.length ? s.locks.map((c) => first(HEROES[c].name)).join(' et ') : 'hésite encore'}</span>${s.grudge ? `<small class="gr" title="+${s.grudge * 2} au prochain jet de butin">Rancune ${s.grudge}</small>` : ''}</div></li>`).join('')}</ul>
    ${M.me === 0 ? `<button class="main big ${ready ? 'glowing' : ''}" data-do="start" ${ready ? '' : 'disabled'}>Descendre</button>` : '<p>L’hôte donne le départ.</p>'}</footer>`;
  const spot = () => { const r = $('.hall .figure', app)?.getBoundingClientRect(); return r && { cx: r.left + r.width / 2, hz: r.bottom + app.scrollTop - 12, R: Math.min(r.height * 0.52, r.width * 0.62) }; };
  horizon.show({ mode: 'hall', spot }); if (had) $(`[data-look="${had}"]`, app)?.focus({ preventScroll: true });
  const now = me.locks.join(); if (lobby.locks !== undefined && lobby.seat === M.code && now.length > lobby.locks.length) oath(); lobby.locks = now; lobby.seat = M.code;
  duel(); frame();
}
/** Le héros choisi fait le serment : un éclat part du sol. */
function oath() { const r = $('.hall .figure', app)?.getBoundingClientRect(); if (!r) return; sound('block'); if (fx.calm.matches) return; const p = { x: r.left + r.width / 2, y: r.bottom - 14 }; fx.pace = 1; fx.wave(p, '#ffb367', r.width * 0.9, 800); fx.wave(p, '#f1e7d0', r.width * 0.6, 600); fx.sparks({ x: p.x, y: p.y - r.height * 0.4 }, '#ffe2b0', 46, { s: 2, up: 90, ms: 900 }); fx.motes({ x: p.x, y: p.y - 20 }, '#ffb367', 30, r.width / 130); $('.hall .figure .pic', app)?.animate([{ filter: 'brightness(2.6) drop-shadow(0 0 20px #ff8b3d)' }, { filter: 'brightness(1) drop-shadow(0 0 20px #0b0a0d)' }], 700); }
/** Choix du palier des Ténèbres, au salon. L'hôte règle, tout le monde voit. */
function dusk() {
  const n = M.gloom ?? 0, top = M.reach ?? 0, host = M.me === 0;
  if (!top) return '<p class="voices">Remontez de l’étage 2, et vous pourrez repartir dans les Ténèbres. <button class="link" data-do="gloom">Voir les paliers</button></p>';
  return `<section class="dusk ${n ? 'on' : ''}"><div class="step">${host ? `<button data-gloom="${n - 1}" ${n ? '' : 'disabled'} aria-label="Un palier de moins">−</button>` : ''}<b>${n}</b>${host ? `<button data-gloom="${n + 1}" ${n < top ? '' : 'disabled'} aria-label="Un palier de plus">+</button>` : ''}</div>
    <div><h3>Ténèbres${n ? ` : ${GLOOM[n - 1].name}` : ''}</h3><p>${n ? `${GLOOM[n - 1].text}${n > 1 ? ` Et les ${n > 2 ? `${n - 1} règles` : 'règles'} d’avant.` : ''} +${n * 10} % de vestiges.`.replace('Et les règles d’avant', 'Et la règle d’avant') : `Le donjon tel que vous le connaissez. ${top > 1 ? `${top} paliers sont ouverts.` : 'Un palier est ouvert.'}`}</p></div><button class="quiet" data-do="gloom">Toutes les règles</button></section>`;
}
function duel() {
  const d = M.duel;
  if (!d) { if ($('.duel', over)) over.innerHTML = ''; return; }
  const inIt = d.in.includes(M.me) || (d.shown && d.shown[M.me]), H = HEROES[d.cls];
  const people = d.all.map((i) => `<li class="${d.in.includes(i) ? '' : 'out'} ${d.winner === i ? 'win' : ''}">${d.shown?.[i] ? icon(d.shown[i], 'sign') : `<span class="sign wait">${d.chosen.includes(i) ? '✓' : '…'}</span>`}<b>${esc(M.seats[i].name)}</b></li>`).join('');
  over.innerHTML = `<div class="veil"><section class="duel sheet" role="dialog" aria-label="Duel">${d.shown || d.winner !== null ? '' : pic('x-duel')}<h2>${d.winner !== null ? `${esc(M.seats[d.winner].name)} part avec ${esc(H.name)}` : `Qui part avec ${esc(H.name)} ?`}</h2>
    <p>${d.winner !== null ? 'Les autres gagnent 1 point de Rancune : +2 à leur prochain jet de butin.' : d.shown ? 'Égalité. On recommence.' : inIt ? `${d.all[0] === M.me ? 'Tu lances le défi' : `${esc(M.seats[d.all[0]].name)} te défie`}. Choisis en secret.` : 'Le duel est en cours.'}</p><ul class="fighters">${people}</ul>
    ${!d.shown && d.in.includes(M.me) ? `<div class="signs">${SIGNS.map((s) => `<button data-sign="${s}" class="${d.mine === s ? 'on' : ''}" ${d.mine ? 'disabled' : ''}>${icon(s)}<span>${s}</span></button>`).join('')}</div><div class="fuse" style="animation-duration:${d.ms}ms"></div>` : ''}</section></div>`;
}

// --- Partie : éléments communs --------------------------------------------------------------------------
let lastLight = 10, seenLight = 10; // pour faire mourir à l'écran la flamme qu'on vient de dépenser
function topbar(title) {
  const g = G(), s = { ...SCHEMES[g.scheme], cost: schemeCost(g, g.scheme) }, n = Math.min(g.shadow, s.cost);
  seenLight = lastLight; lastLight = g.light;
  return `<header class="hud"><div class="lamp ${g.light <= 2 ? 'low' : ''}" style="--lit:${g.light / 10}" title="Braises de la lanterne">${pic('lanterne')}<div><span class="cap"><b>${g.light}</b> braise${g.light > 1 ? 's' : ''}</span><span class="flames">${Array.from({ length: 10 }, (_, i) => `<i class="${i < g.light ? 'on' : i < seenLight ? 'out' : ''}"></i>`).join('')}</span></div></div>
    <div class="where">${title}</div>
    <button class="dread ${n >= s.cost - 1 ? 'near' : ''}" data-do="scheme" title="${esc(s.text)}"><div><span class="lab">Le donjon prépare</span><b>${esc(s.name)}</b><span class="drops" aria-label="${n} ombres sur ${s.cost}">${Array.from({ length: s.cost }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>${g.curses.length ? `<span class="omens">À l’œuvre : ${g.curses.map((c) => SCHEMES[c].name).join(', ')}</span>` : ''}</div>${pic(schemePic(g.scheme))}</button>
    <button data-do="menu" class="menu" aria-label="Menu">☰</button></header>`;
}
/** Réserve propre au héros : les Plaques d'Aldric, ou sa ressource. */
const reserve = {}; // dernière valeur montrée, pour faire voir ce qui vient d'être perdu
function gauge(cls, u) {
  const r = HEROES[cls].res, [name, n, max, kind] = cls === 'aldric' ? ['Plaques', u.plates, 5, 'plates'] : r ? [r.name, u.res, r.max, cls === 'brom' ? 'rage' : ''] : [];
  if (!name) return '';
  const was = reserve[u.id] ?? n; reserve[u.id] = n;
  return `<div class="gauge ${kind}" title="${esc(HEROES[cls].powerText)}" aria-label="${name} : ${n} sur ${max}"><span class="lab">${name}</span>${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : i < was ? 'out' : ''}">${kind === 'plates' ? '' : icon(r.icon)}</i>`).join('')}<b>${n}<small>/${max}</small></b></div>`;
}
let lastPa = {};
function gems(u, cost) {
  const was = lastPa.id === u.id ? lastPa.n : u.pa; lastPa = { id: u.id, n: u.pa };
  return `<span class="pa ${u.pa ? '' : 'empty'}" title="Points d’action"><span class="gems">${Array.from({ length: Math.max(3, u.pa) }, (_, i) => `<i class="${i < u.pa ? `on ${i >= u.pa - cost ? 'will' : ''}` : i < was ? 'gone' : ''}"></i>`).join('')}</span><b>${u.pa}</b><small>PA</small></span>`;
}
let fxShown = null, fxOpen = null; // héros dont le panneau d'effets est ouvert
function effectsTab(i) { const E = effectsOn(G(), i), n = E.good.length + E.bad.length, on = fxOpen === i; return `<button class="more ${on ? 'on' : ''} ${E.bad.length ? 'hurt' : ''}" data-effects="${i}" aria-expanded="${on}" title="Effets actifs" aria-label="Effets actifs : ${n}">${icon('chevron')}${n ? `<b>${n}</b>` : ''}</button>`; }
function effectsPanel() {
  const g = G(), h = g.heroes[fxOpen];
  if (!h) { fxShown = null; return ''; }
  const E = effectsOn(g, fxOpen), list = (title, cls, l) => (l.length ? `<h4 class="${cls}">${title}</h4><ul>${l.map((x) => `<li class="${cls}">${icon(x.icon)}<div><p><b>${esc(x.name)}</b>${x.n !== '' ? `<span class="n">${x.n}</span>` : ''}</p><p>${esc(x.text)}</p>${x.when ? `<small>${esc(x.when)}</small>` : ''}</div></li>`).join('')}</ul>` : '');
  const still = fxShown === fxOpen; fxShown = fxOpen;
  return `<aside class="effects ${still ? 'still' : ''}" aria-label="Effets actifs sur ${esc(first(h.name))}"><header><h3>${esc(first(h.name))}</h3><button data-effects="${fxOpen}" aria-label="Fermer">✕</button></header>${list('L’aident', 'good', E.good)}${list('Le gênent', 'bad', E.bad)}${E.good.length + E.bad.length ? '' : '<p class="none">Rien de particulier en ce moment.</p>'}${list('Toujours', 'base', E.base)}</aside>`;
}
/** L'écu de la Garde, posé sur un portrait. */
const guardOf = (u) => `<span class="gd ${u?.guard ? '' : 'none'}" title="Garde : absorbe ${u?.guard ?? 0} dégâts, jusqu’à la prochaine manche">${icon('shield')}<b>${u?.guard ?? 0}</b></span>`;
/** Dégâts annoncés sur chaque unité. */
function threatsOn(C) { const hits = {}; for (const u of C.units) if (u.intent?.hit) hits[u.intent.hit] = (hits[u.intent.hit] ?? 0) + u.intent.dmg; for (const [id, n] of Object.entries(C.threat ?? {})) hits[id] = (hits[id] ?? 0) + n; return hits; }
/** Un coup annoncé rogne déjà la barre de vie, Garde déduite. */
const lossOf = (u, n) => { const real = Math.min(u.hp, Math.max(0, (n ?? 0) - (u.guard ?? 0))); return real ? `<i class="loss" style="left:${(100 * (u.hp - real)) / u.max}%;width:${(100 * real) / u.max}%"></i>` : ''; };
// Où regarder le visage de chaque ennemi, en pour cent du dessin.
const FACE = { rampant: '37% 46%', veilleur: '51% 9%', mouchette: '54% 54%', arbaletrier: '46% 11%', portebraise: '76% 42%', concierge: '56% 18%', choriste: '49% 10%', penitent: '64% 13%', reliquaire: '50% 40%', bedeau: '47% 9%', ossuaire: '56% 17%', basse: '50% 2%', tenor: '50% 0%', soprano: '51% 3%', coulee: '57% 9%', forgeur: '54% 15%', aveugle: '50% 42%', chainier: '56% 18%', mineur: '60% 54%', allumeur: '50% 13%', couvrefeu: '50% 48%', 'basse-muet': '50% 2%', 'tenor-muet': '50% 2%', 'soprano-muet': '88% 0%' };
/** Le portrait d'un ennemi. Dans le Chœur, seul celui qui chante a la bouche ouverte. */
const shape = (u) => (FOES[u.type]?.voice && u.intent?.act !== 'song' ? `${u.type}-muet` : u.type), likeness = (u) => (shape(u) === u.type ? `f-${u.type}` : `p-${shape(u)}`);
/** Ce qu'un ennemi s'apprête à faire. */
function aimOf(u) {
  const it = u.intent, who = it?.aim ? esc(first(nameOf(it.aim))) : ''; if (!it) return '<span class="do">Dans le noir</span>';
  if (STILL[it.act]) return `<span class="do">${STILL[it.act]}</span>`;
  if (it.act === 'song') return `<span class="do hot">${it.songs.map((x) => icon(SONGS[x].icon)).join('')}${it.dmg || ''}${it.need ? ` <em>briser ${it.took}/${it.need}</em>` : ''}</span>`;
  return `<span class="do ${it.hit || it.act === 'slam' ? 'hot' : ''}">${icon(ACTS[it.act])}${it.dmg ? `<b>${it.dmg}</b>` : ''}${it.hit ? who : it.aim ? `vers ${who}` : it.act === 'slam' ? 'zone' : ''}</span>`;
}
/** Les adversaires, à droite : un portrait, sa vie, sa Garde, et ce qu'il prépare. */
function foesList(C) {
  const l = C.units.filter((u) => u.side === 'foe').sort((a, b) => !!a.hidden - !!b.hidden || !!FOES[b.type]?.boss - !!FOES[a.type]?.boss || !!b.trait - !!a.trait); if (!l.length) return '';
  const can = new Set(choices()?.units ?? []);
  return `<ul class="foes ${l.length > 4 ? 'many' : ''}" aria-label="Adversaires">${l.map((u) => {
    if (u.hidden) return `<li data-foe="${u.id}" class="lurk ${can.has(u.id) ? 'aim' : ''}"><span class="bust">?</span><div><b>Silhouette</b><span class="do">Éclaire-la</span></div></li>`;
    const F = FOES[u.type], st = [u.fire && `<span class="f">Feu ${u.fire}</span>`, u.heat && `<span class="f">+${u.heat}</span>`, u.mark && `<span>Marqué ${u.mark}</span>`, u.root && '<span>Entravé</span>', u.rift && '<span>Faille</span>', u.weak && `<span>Affaibli ${u.weak}</span>`].filter(Boolean).join('');
    return `<li data-foe="${u.id}" class="${F.boss ? 'boss' : ''} ${u.trait ? 'elite' : ''} ${u.dark ? 'dark' : ''} ${can.has(u.id) ? 'aim' : ''}"><span class="bust"><i class="face ${u.soul ? 'shade' : ''}" style="background-image:url(art/${u.soul ? `h-${u.soul.cls}` : likeness(u)}.webp);background-position:${u.soul ? '50% 0' : FACE[shape(u)] ?? '50% 10%'}${u.soul ? ';background-size:cover' : ''}"></i>${guardOf(u)}</span><div><b>${u.soul ? esc(first(u.soul.name)) : F.name}</b>${u.trait ? `<small>${TRAITS[u.trait].name}</small>` : u.soul ? '<small>Revenant</small>' : ''}<span class="hp"><i style="width:${(100 * u.hp) / u.max}%"></i><em>${u.hp}<small>/${u.max}</small></em></span><span class="ln">${aimOf(u)}${st}</span></div></li>`;
  }).join('')}</ul>`;
}
function party() {
  const g = G(), C = g.combat, hits = C ? threatsOn(C) : {};
  return `${effectsPanel()}<ul class="party">${g.heroes.map((h, i) => {
    const u = C && unit(C, `h${i}`), s = M.seats[h.seat], hp = u ? u.hp : h.hp, bearer = C ? C.lantern.on === `h${i}` : g.bearer === i;
    return `<li data-seat="${h.seat}" data-hero="${i}" class="${ours(i) && C && i === cur ? 'cur' : ''} ${u?.down ? 'down' : ''} ${u?.ready ? 'rdy' : ''} ${bearer ? 'bearer' : ''} ${hp <= h.max / 3 ? 'weak' : ''}"><span class="bust">${pic(`h-${h.cls}`)}${bearer ? `<span class="hold" title="Porte la lanterne">${icon('lantern')}</span>` : ''}${u && !u.out ? guardOf(u) : ''}</span><div><b>${esc(first(h.name))}</b><small>${esc(s?.name ?? '')}${s && !s.online ? (s.auto ? ', automate' : ', absent') : ''}</small>
      <span class="hp"><i style="width:${(100 * hp) / h.max}%"></i>${u && !u.out && !u.down ? lossOf(u, hits[u.id]) : ''}<em>${hp}<small>/${h.max}</small>${hits[u?.id] && !u.out ? `<strong title="Dégâts annoncés">−${hits[u.id]}</strong>` : ''}</em></span><small class="st">${[u && (u.out ? 'dehors' : u.down ? 'à terre' : `<span class="dots" title="${u.pa} points d’action">${'<i></i>'.repeat(u.pa)}</span>${u.pa ? '' : '0 PA'}<span class="held">${u.held} carte${u.held > 1 ? 's' : ''}</span>`)].filter(Boolean).join('')}${h.wounds ? `<span class="bad">${h.wounds} Blessure${h.wounds > 1 ? 's' : ''}</span>` : ''}${h.grudge ? `<span class="bad">Rancune ${h.grudge}</span>` : ''}</small></div>
      ${effectsTab(i)}${u && !u.out ? gauge(h.cls, u) : ''}${s?.vacant && !s.auto ? `<button data-auto="${h.seat}">Confier à l’automate</button>` : ''}</li>`;
  }).join('')}</ul>`;
}
/** Portraits de ceux qui préfèrent le choix `k`. */
const fans = (wish, k) => wish.flatMap((v, i) => (v === k ? [`<span class="fan ${ours(i) ? 'me' : ''}" title="${esc(first(G().heroes[i].name))} préfère ce choix">${pic(`h-${G().heroes[i].cls}`)}<small>${esc(first(G().heroes[i].name))}</small></span>`] : [])).join('');
/** Qui a déjà choisi, et qui la table attend encore. `done(i)` : le héros i a fini. */
function quorum(done, mine = () => null) {
  const g = G(), back = own().filter((i) => done(i) && mine(i)).map((i) => `<div class="mychoice"><span>${g.solo ? `${esc(first(g.heroes[i].name))} : ` : 'Ton choix : '}<b>${esc(mine(i))}</b></span><button data-undo="${i}">Changer d’avis</button></div>`).join('');
  if (g.solo) return back;
  const left = g.heroes.flatMap((h, i) => (done(i) ? [] : [i])), me = left.some(ours), last = me && left.every(ours);
  const say = last ? 'Tous les autres ont choisi. Il ne reste que toi.' : me ? '' : `En attente de ${left.map((i) => esc(first(g.heroes[i].name))).join(', ')}…`;
  return `<div class="roll ${last ? 'last' : ''}" role="status"><ul>${g.heroes.map((h, i) => `<li class="${done(i) ? 'done' : ''} ${ours(i) ? 'me' : ''}">${pic(`h-${h.cls}`)}<i aria-hidden="true">${done(i) ? '✓' : '…'}</i><b>${esc(first(h.name))}</b><small>${done(i) ? 'a choisi' : ours(i) ? 'à toi' : 'réfléchit'}</small></li>`).join('')}</ul>${say ? `<p>${say}</p>` : ''}${back}</div>`;
}

// --- Combat -----------------------------------------------------------------------------------------------
const ACTS = { strike: 'blade', shoot: 'push', snuff: 'candle', flee: 'wind', run: 'step', slam: 'key', chant: 'wave', hook: 'hook', bind: 'hook', stoke: 'burst', card: 'book', none: 'eye' }, STILL = { none: 'étourdi', rise: 'se relève', hush: 'chant brisé' };
const sim = () => ({ gloom: G().gloom, light: G().light, heroes: G().heroes, combat: G().combat }); // le moteur accepte la vue d'un joueur pour ses calculs de portée
function combat() {
  const g = G(), C = g.combat;
  document.body.className = 'fight';
  stage.arena(C, `c${C.id}`, g.depth); stage.sync(C); ambience(g.light / 10, C.kind === 'ascent' ? 'remontee' : (C.kind === 'boss' ? ['concierge', 'choeur', 'allumeur', 'couvrefeu'] : ['combat', 'nef', 'forge'])[g.depth - 1]);
  const title = { fight: 'Combat', elite: 'Salle maudite', precedent: 'Le Revenant', boss: FLOORS[g.depth].bossName, ascent: 'La Remontée' }[C.kind];
  const limit = C.sun !== undefined ? `Jour <b class="day">${C.day}/4</b>${C.knell ? ` · ${innerWidth < 760 ? 'cloche' : 'la cloche sonne'} ${C.knell.ring === 'near' ? 'tout près' : 'loin'}${innerWidth < 760 ? '' : ' de lui'}` : ''}` : C.kind === 'ascent' ? (C.round > C.limit ? 'L’obscurité blesse tout le monde' : opened(C) ? 'Sortie ouverte' : `Herse ${C.gate.done}/${C.gate.need}`) : C.posts?.length && C.round < C.limit ? `Réverbères ${C.posts.filter((k) => k.on).length}/${C.posts.length}${C.might ? ` · +${C.might} dégâts` : ''}` : C.cresc ? `Crescendo : +${C.cresc} aux chants` : C.round >= C.limit ? 'L’obscurité blesse tout le monde' : C.round >= 7 && C.kind !== 'boss' ? 'Bruit : +1 ombre par manche' : '';
  app.innerHTML = `${topbar(`<b>${title}</b><span>Manche ${C.round}${C.kind === 'ascent' && C.round <= C.limit ? ` sur ${C.limit}` : ''}${limit ? ` · ${limit}` : ''}${C.reinforce ? ` · renforts à la manche ${C.reinforce[0] ?? 2}` : ''}</span>${score(C)}`)}${party()}<div class="cam" role="group" aria-label="Caméra"><button data-do="left" title="Tourner à gauche (←)" aria-label="Tourner à gauche">${icon('turnl')}</button><button data-do="recenter" title="Vue de départ (R)" aria-label="Vue de départ">${icon('target')}</button><button data-do="right" title="Tourner à droite (→)" aria-label="Tourner à droite">${icon('turnr')}</button></div>${foesList(C)}<aside id="info"></aside><section class="table">${table(C)}</section>`;
  tagsFor(C); marks(); frame();
}
/** La partition du Chœur : qui chante quoi cette manche, et la suite. */
function score(C) {
  if (!C.score) return '';
  const left = C.units.filter((u) => FOES[u.type]?.voice), by = (s) => left.find((u) => u.intent?.songs?.includes(s)) ?? left.find((u) => FOES[u.type].voice === s) ?? left[0];
  return `<ol class="score" aria-label="Partition du Chœur">${C.score.slice(0, C.sung + 2).map((s, i) => `<li class="${i < C.sung ? 'now' : ''}" title="${esc(SONGS[s].text)}">${icon(SONGS[s].icon)}<div><b>${SONGS[s].name}${i < C.sung && by(s)?.intent?.need ? ` <i class="rest" title="Dégâts à faire pour briser le chant">${by(s).intent.took}/${by(s).intent.need}</i>` : ''}</b><small>${i < C.sung ? esc(FOES[by(s)?.type]?.name ?? '') : i === C.sung ? 'ensuite' : 'puis'}</small></div></li>`).join('')}</ol>`;
}
/** Cartes de la main qu'on n'avait pas encore montrées : elles arrivent de la pioche. */
const shown = {};
function freshIn(id, hand) { const old = [...(shown[id] ?? [])]; shown[id] = [...hand]; return hand.map((r) => { const k = old.indexOf(r); if (k >= 0) old.splice(k, 1); return k < 0; }); }
function table(C) {
  const mine = ours(cur) && unit(C, `h${cur}`);
  if (!mine) return '<p class="wait">Tu regardes.</p>';
  const u = mine, S = sim(), K = sel && u.hand[sel.i] !== undefined ? card(u.hand[sel.i]) : null;
  const tip = tipFor(C, u);
  const near = (f) => C.units.filter((o) => o.side === 'hero' && o !== u && !o.out && dist(C, o.c, u.c) <= 1 && f(o));
  const does = [];
  if (!u.out && !u.ready) {
    if (!u.down) {
      for (const o of near((x) => x.down)) does.push(`<button class="glow" data-lift="${o.id}">${icon('hand')}Relever ${first(nameOf(o.id))} <small>${g1(S.light)}</small></button>`);
      if (C.lantern.on === u.id && !C.passed) for (const o of near((x) => !x.down)) does.push(`<button data-pass="${o.id}">${icon('lantern')}Donner à ${first(nameOf(o.id))}</button>`);
      if (!C.lantern.on && dist(C, C.lantern.at, u.c) <= 1) does.push(`<button class="glow" data-do="grab">${icon('lantern')}Ramasser <small>1 PA</small></button>`);
      for (const k of C.posts ?? []) if (!k.on && dist(C, k.c, u.c) <= 1) does.push(`<button class="glow" data-relight="${k.c}" ${u.pa < 1 || S.light < 1 ? 'disabled' : ''}>${icon('flame')}Rallumer le réverbère <small>1 PA, 1 braise</small></button>`);
      for (const o of C.sun === undefined ? [] : C.units.filter((x) => x.soul && !x.ally && dist(C, x.c, u.c) <= 1)) { // parler à un mort, ou lui tendre une braise
        const n = first(o.soul.name), cost = emberOf(o), calm = o.side === 'soul';
        if (calm) does.push(`<button class="glow" data-call="${o.id}" ${u.pa < 1 || u.called === C.round ? 'disabled' : ''}>${icon('wave')}Parler à ${esc(n)} <small>${u.called === C.round ? 'une fois par manche' : `1 PA, ${o.talk}/${o.need}`}</small></button>`);
        does.push(`<button class="fire" data-call="${o.id}" data-ember="1" ${u.pa < 1 || S.light < cost ? 'disabled' : ''}>${icon('flame')}Tendre ${cost > 1 ? `${cost} braises` : 'une braise'} à ${esc(n)} <small>1 PA</small></button>`);
      }
      if (!opened(C) && atGate(C, u)) does.push(`<button class="glow" data-do="gate" ${u.heaved === C.round || u.pa < 1 ? 'disabled' : ''}>${icon('push')}${u.heaved === C.round ? 'Cran levé' : 'Lever la herse'} <small>${u.heaved === C.round ? 'un par manche' : '1 PA'}</small></button>`);
      if (opened(C) && C.exit.includes(u.c) && C.kind !== 'boss') does.push(`<button class="${C.kind === 'ascent' ? 'glow' : ''}" data-do="exit">${C.kind === 'ascent' ? 'Sortir !' : 'Fuir par la porte'}</button>`);
    }
  }
  const fresh = freshIn(u.id, u.hand);
  const team = own().length > 1 ? `<div class="swap">${own().map((i) => `<button data-hero="${i}" class="${i === cur ? 'on' : ''}">${first(G().heroes[i].name)}</button>`).join('')}</div>` : '';
  const why = K && canPlay(S, u, u.hand[sel.i], sel.mode === 'boost');
  const go = K && K.to.kind === 'none' && ['play', 'boost'].includes(sel.mode) && !why, no = K && { play: canPlay(S, u, u.hand[sel.i]), boost: canPlay(S, u, u.hand[sel.i], true) };
  const token = (attrs, cls, ic, name, cost) => `<button ${attrs} class="act ${cls}"><span class="seal">${icon(ic)}</span><span class="tx"><b>${name}</b><small>${cost}</small></span></button>`;
  const modes = K && !u.ready ? `<div class="modes" role="group" aria-label="Que faire de cette carte ?">
      ${token(`data-mode="play" ${no.play ? 'disabled' : ''} title="${esc(no.play ?? '')}"`, sel.mode === 'play' ? 'on' : '', { foe: 'blade', ally: 'hand', cell: 'target', none: 'burst' }[K.to.kind], 'Jouer', K.dead ? 'injouable' : u.down ? 'gratuit' : `${K.cost} PA`)}
      ${K.boost && u.cls !== 'nyra' ? token(`data-mode="boost" ${no.boost ? 'disabled' : ''} title="${esc(no.boost ?? '')}"`, `fire ${sel.mode === 'boost' ? 'on' : ''}`, 'flame', 'Embraser', `${K.cost} PA, ${{ gratuit: 'gratuit', mana: '2 Mana', braise: '1 braise' }[boostCost(S, u)]}`) : ''}
      ${token(`data-mode="step" ${steps(S, u).length ? '' : 'disabled'}`, sel.mode === 'step' ? 'on' : '', 'step', 'Marcher', 'sacrifie la carte')}
      ${token('data-do="keep"', `keep ${keep[cur] === sel.i ? 'on' : ''}`, 'key', keep[cur] === sel.i ? 'Gardée' : 'Garder', 'pour la suite')}
      ${go ? `<button class="main go-now" data-do="confirm">Confirmer</button>` : ''}</div>` : '';
  const ask = !K || u.ready ? '' : why ? why : sel.mode === 'step' ? 'Choisis une case, à 2 pas au plus.' : sel.to ? 'Où l’envoyer ?' : { foe: targets(S, u, u.hand[sel.i])?.length ? 'Choisis un ennemi.' : u.cls === 'silas' ? 'Aucun ennemi à portée.' : 'Aucun ennemi à portée. Approche, ou éclaire-le.', ally: 'Choisis un allié.', cell: 'Choisis une case.', none: 'Sans cible : confirme pour la jouer.' }[K.to.kind];
  const busy = C.units.filter((x) => x.side === 'hero' && !x.out && !x.ready).map((x) => first(nameOf(x.id))), state = u.out ? '<b>Tu es dehors.</b><span>Les autres arrivent.</span>' : u.ready ? `<b>Prêt.</b><span>${busy.join(', ') || 'Les ennemis'} ${busy.length > 1 || !busy.length ? 'jouent' : 'joue'} encore…</span>` : '';
  return `${does.length ? `<div class="does">${does.join('')}</div>` : ''}<div class="order">${state || ask || tip ? `<div class="line ${state ? 'done' : ask ? (why ? 'stop' : 'aim') : ''}">${state || ask || tip}</div>` : ''}${modes}</div><div class="detail">${K ? cardText(u.hand[sel.i]) : ''}${K?.id === 'echo' && u.spell ? `<span class="l"><b>Dernier sort :</b> ${esc(card(u.spell.ref).name)}</span>` : ''}</div>
    <div class="hand ${u.ready || u.out ? 'off' : ''}" style="--n:${u.hand.length}">${u.hand.map((r, i) => cardHtml(r, { from: giftOf(G().heroes[cur], r), attrs: `style="--i:${i}" data-card="${i}" aria-pressed="${sel?.i === i}"`, cls: `${sel?.i === i ? 'sel' : ''} ${canPlay(S, u, r) ? 'no' : ''} ${keep[cur] === i ? 'kept' : ''} ${fresh[i] ? 'fresh' : ''}` })).join('')}</div>
    <div class="foot"><div class="side">${team}<button class="pile" data-do="piles" title="Voir la pioche et la défausse"><i></i>Pioche ${u.drawn}</button></div>${u.down ? '<span class="pa empty">À terre : 1 carte</span>' : gems(u, K && !why && ['play', 'boost'].includes(sel.mode) ? K.cost : 0)}<div class="side">
    ${u.out ? '' : u.ready ? '<button data-do="unready">Je reprends</button>' : `<button class="main end ${u.pa && !u.down ? '' : 'glowing'}" data-do="ready">${icon('bell')}Finir ma manche</button>`}</div></div>`;
}
const g1 = (light) => (light > 0 ? '1 PA, 1 braise' : '2 PA');
function tipFor(C, u) {
  const n = Math.floor(local.get('vp-tips') ?? 0);
  if (C.gate) return opened(C) ? 'La herse est levée : gagne la sortie.' : atGate(C, u) ? 'Lève la herse d’un cran, puis tiens la porte.' : 'Rejoins la herse. Il faut la lever pour sortir.';
  if (C.sun !== undefined && C.round < 7) return C.day >= 4 ? 'Il fait jour. Gardez les quatre debout, et finissez-en.' : C.recall ? 'Le mort marqué va être repris à la fin de la manche.' : 'Va te placer à côté d’un mort, et parle-lui. Chaque rallié retire un quart du fer.';
  if (C.posts?.length && C.round < 4) return 'Reste à côté du réverbère marqué : l’Allumeur ne pourra pas l’éteindre.';
  if (!C.round || n > 3) return u.relay && u.hand.some((r) => card(r).relay) ? 'Relais actif : un allié vient de jouer.' : '';
  return [
    'Choisis une carte, puis sa cible. Une carte sacrifiée fait marcher de 2 cases.',
    'Le chiffre au-dessus d’un ennemi éclairé est le coup qu’il prépare. Déplace-toi pour l’éviter.',
    'Dans la lumière, tu peux embraser une carte pour 1 braise. Le donjon gagne alors 1 ombre.',
    'Touche un ennemi pour lire sa règle. Touche une case vide pour la montrer aux autres.'][n];
}
function tagsFor(C) {
  const hits = threatsOn(C);
  for (const t of [...tags.querySelectorAll('[data-tag], [data-foot]')]) t.remove();
  tags.insertAdjacentHTML('beforeend', C.units.filter((u) => !u.out).map((u) => {
    if (u.side === 'soul') { const it = u.intent, back = C.recall === u.id ? `<span class="in">${icon('bell')}rappelé</span>` : ''; return `<div class="tag soul ${u.ally ? 'kin' : ''} ${C.lit[u.c] ? '' : 'dark'}" data-tag="${u.id}">${u.ally && it ? `<span class="it"><em class="ref">${esc(card(it.ref).name)}</em>${it.guard ? `${icon('shield')}${it.guard} ` : ''}${it.heal ? `+${it.heal} ` : ''}${it.hit ? `${icon('blade')}${it.dmg} ${esc(first(nameOf(it.hit)).replace(/^Le$/, 'Couvre-feu'))}` : it.guard || it.heal ? '' : 'approche'}</span>` : ''}<span class="sts">${back}<span class="s">${esc(first(u.soul.name))}${u.ally ? '' : ` ${'●'.repeat(u.talk)}${'○'.repeat(Math.max(0, u.need - u.talk))}`}</span></span></div>`; }
    if (u.hidden) return `<div class="tag foe lurk" data-tag="${u.id}"><span class="it">?</span></div>`;
    const st = [u.guard && `<span class="s g">${icon('shield')}${u.guard}</span>`, u.fire && `<span class="s f">Feu ${u.fire}</span>`, u.rift && '<span class="s">Faille</span>', u.root && '<span class="s">Entravé</span>', u.plates && `<span class="s">${icon('shard')}${u.plates}</span>`, u.bonus && `<span class="s">+${u.bonus}</span>`, u.heat && `<span class="s f">Chauffé +${u.heat}</span>`, C.ties?.some((l) => l.includes(u.id)) && `<span class="s">${icon('hook')}Enchaîné</span>`, u.mark && `<span class="s">Marqué +${u.mark}</span>`, u.veil && '<span class="s">Caché</span>', u.firm && '<span class="s">Inébranlable</span>', u.thorn && `<span class="s">Riposte ${u.thorn}</span>`, u.undying && '<span class="s">Tient bon</span>'].filter(Boolean).join('');
    const it = u.intent, tgt = it?.aim ? first(nameOf(it.aim)) : '';
    const why = u.side === 'hero' ? (hits[u.id] ? `<span class="in" title="Dégâts annoncés">−${hits[u.id]}</span>` : '') : it ? (STILL[it.act] ? `<span class="it">${STILL[it.act]}</span>` : it.act === 'song' ? `<span class="it hot" title="Dégâts à faire pour briser le chant">${it.songs.map((x) => icon(SONGS[x].icon)).join('')}${it.dmg || ''}<span class="brk"> briser ${it.took}/${it.need}</span></span>` : `<span class="it ${it.hit || it.act === 'slam' ? 'hot' : ''}">${it.ref ? `<em class="ref">${esc(card(it.ref).name)}</em>` : ''}${icon(ACTS[it.act])}${it.guard ? `<i class="plus">${icon('shield')}${it.guard}</i>` : ''}${it.dmg || ''}${it.hit ? ` ${esc(tgt)}` : it.aim ? ` → ${esc(tgt)}` : ''}</span>`) : '<span class="it">?</span>';
    const cls = `tag ${u.side} ${u.id === `h${cur}` ? 'me' : ''} ${u.dark ? 'dark' : ''} ${u.down ? 'down' : ''}`; // l'intention au-dessus de la tête, la vie au pied du socle
    return `${why || st ? `<div class="${cls}" data-tag="${u.id}">${why}${st ? `<span class="sts">${st}</span>` : ''}</div>` : ''}<div class="${cls}" data-foot="${u.id}" data-max="${u.max}"><span class="bar"><i style="width:${(100 * u.hp) / u.max}%"></i><b>${u.hp}</b></span></div>`;
  }).join(''));
}
stage.onFrame = () => {
  const set = [];
  for (const t of tags.children) if (t.dataset.foot) { t.hidden = !stage.units.has(t.dataset.foot); const p = stage.project(t.dataset.foot, 0); t.w ??= t.offsetWidth; t.h ??= t.offsetHeight; p.y -= t.h * 0.3; t.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,0)`; if (!t.hidden) set.push({ x: p.x, y: p.y + t.h, w: t.w, h: t.h }); }
  const l = [...tags.children].filter((t) => t.dataset.tag).map((t) => ({ t, w: (t.w ??= t.offsetWidth), h: (t.h ??= t.offsetHeight), ...stage.project(t.dataset.tag, stage.height(t.dataset.tag) + 0.08) })).sort((a, b) => b.y - a.y);
  for (const k of l) { // de l'avant vers le fond : une étiquette qui en couvre une autre monte d'un cran
    for (let n = 0; n < 2; n++) for (const o of set) if (Math.abs(o.x - k.x) < (o.w + k.w) / 2 && k.y > o.y - o.h - 1 && k.y - k.h < o.y) k.y = o.y - o.h - 2;
    set.push(k); k.t.style.transform = `translate(${k.x}px,${k.y}px) translate(-50%,-100%)`;
  }
};

/** Cibles et cases valides pour la carte choisie. */
function choices() {
  const C = G()?.combat, u = C && ours(cur) && unit(C, `h${cur}`);
  if (!u || !sel || u.ready) return null;
  const ref = u.hand[sel.i], S = sim();
  if (ref === undefined) return null;
  if (sel.mode === 'step') return { cells: steps(S, u) };
  if (canPlay(S, u, ref, sel.mode === 'boost')) return null;
  if (sel.to) return { cells: destinations(S, ref, unit(C, sel.to)) };
  const l = targets(S, u, ref);
  return !l ? null : ['foe', 'ally'].includes(card(ref).to.kind) ? { units: l } : { cells: l };
}
function marks() {
  const C = G()?.combat;
  if (!C) return stage.mark({});
  const c = choices(), set = { danger: C.slam, door: [...(C.recall ? [{ c: unit(C, C.recall)?.c ?? C.sun }] : []), ...C.doors.filter((d) => d.state === 'marked'), ...(C.posts ?? []).filter((k) => k.marked)].map((d) => d.c), exit: C.kind === 'ascent' || C.units.every((u) => u.side === 'foe' || u.out || C.exit.includes(u.c)) ? C.exit : [] };
  if (c?.cells) set.go = c.cells;
  if (c?.units) set.foe = c.units.map((id) => unit(C, id).c);
  if (sel?.to) set.chosen = [unit(C, sel.to)?.c ?? 0];
  stage.mark(set);
}
function useCard(extra) { played = { i: sel.i }; act({ t: 'card', h: cur, i: sel.i, boost: sel.mode === 'boost', ...extra }); if ((local.get('vp-tips') ?? 0) < 9) local.set('vp-tips', (local.get('vp-tips') ?? 0) + 0.34); dropCard(); }
/** Après usage, la main se décale : la carte gardée suit. */
function dropCard() { const i = sel.i; if (keep[cur] === i) delete keep[cur]; else if (keep[cur] > i) keep[cur]--; sel = null; }
function strikeAt(id) { const ref = unit(G().combat, `h${cur}`).hand[sel.i]; if (card(ref).to.then) { sel.to = id; return render(); } useCard({ to: id }); }
function clickBoard(x, y) {
  const C = G()?.combat, p = C && stage.pick(x, y);
  if (!p) return;
  const at = (c) => C.units.find((u) => u.c === c && !u.out), c = choices();
  // Une petite figurine peut se cacher derrière une grande : on retient la première cible valide sous le doigt.
  const under = [...p.units.map((id) => unit(C, id)), at(p.cell)].filter(Boolean), u = (c?.units && under.find((x) => c.units.includes(x.id))) || under[0];
  if (c?.units) { if (u && c.units.includes(u.id)) return strikeAt(u.id); } else if (c?.cells) {
    const cell = c.cells.includes(p.cell) ? p.cell : u && c.cells.includes(u.c) ? u.c : null;
    if (cell !== null) { if (sel.mode === 'step') { $('.hand .card.sel')?.classList.add('spent'); act({ t: 'step', h: cur, i: sel.i, cell }); dropCard(); return; } return useCard(sel.to ? { to: sel.to, cell } : { to: cell }); }
  }
  if (sel) { sel = null; return render(); }
  if (u?.side === 'hero' && ours(u.h) && u.h !== cur) { cur = u.h; return render(); }
  if (u) return inspect(u.id);
  inspect(null);
  if (p.cell !== null && !net.solitary) net.send({ t: 'point', cell: p.cell });
}
let foeSeen = null; // ennemi choisi dans la liste
document.addEventListener('pointerover', (ev) => { if (ev.pointerType !== 'mouse') return; const li = ev.target.closest?.('.foes li'); if (li) inspect(li.dataset.foe); else if (stage.spot1 && ev.relatedTarget?.closest?.('.foes')) inspect(null); });
function inspect(id) {
  const box = $('#info'), C = G()?.combat, u = C && unit(C, id);
  stage.spot1 = u ? id : null; for (const r of document.querySelectorAll('.foes li')) r.classList.toggle('on', r.dataset.foe === id);
  if (!box || !u) return box?.classList.remove('on');
  box.classList.add('on');
  if (u.hidden) { box.innerHTML = '<h3>Silhouette</h3><p>Éclaire-la pour savoir ce que c’est. Dans le noir, on ne la vise qu’au contact.</p>'; return; }
  if (u.side === 'soul') { const I = u.intent, K = I?.ref && card(I.ref), who = u.soul.elder ? 'première expédition' : u.soul.player ? `de l’expédition de ${esc(u.soul.player)}` : 'd’une autre expédition';
    box.innerHTML = `${pic(`f-${u.soul.cls}`, u.ally ? '' : 'shade')}<h3>${esc(u.soul.name)} <small>${who}</small></h3>${u.soul.line ? `<p>${esc(u.soul.line)}</p>` : ''}<p>${u.ally ? `${K ? `Va jouer <b>${esc(K.name)}</b>${I.hit ? ` : ${I.dmg} dégâts` : ''}${I.guard ? `, et donner ${I.guard} Garde au héros le plus proche` : ''}${I.heal ? `, et soigner ${I.heal} points de vie` : ''}. ` : ''}Ne peut pas être blessé.` : `Reste immobile, lanterne éteinte. Un héros voisin peut lui parler (1 PA, encore ${u.need - u.talk} fois) ou lui tendre une braise (1 PA).`}</p>${C.recall === u.id ? `<p class="bad">Le donjon le rappelle : à la fin de la manche, ${u.ally ? 'il se taira' : 'il vous attaquera'}.</p>` : ''}`; return; }
  if (u.soul) { const I = u.intent, K = I?.ref && card(I.ref), more = K ? [I.zone && 'et tous ses voisins', I.fire && 'Feu 2', I.root && 'Entravé à la manche suivante', I.guard && `gagne ${I.guard} Garde`, I.heal && `regagne ${I.heal} points de vie`].filter(Boolean) : []; box.innerHTML = `${pic(`f-${u.soul.cls}`, 'shade')}<h3>${esc(first(u.soul.name))} <small>Revenant${u.soul.player ? `, de l’expédition de ${esc(u.soul.player)}` : ''}</small></h3><p>${u.hp}/${u.max} vie</p>${K ? `<p>Va jouer <b>${esc(K.name)}</b> : ${I.dmg} dégâts ${I.range > 1 ? `à ${I.range} cases` : 'au contact'}${more.length ? `, ${more.join(', ')}` : ''}.</p>` : ''}<p>${esc(FOES.revenant.rule)}</p>`; return; }
  if (u.side === 'foe') { const F = FOES[u.type]; box.innerHTML = `${pic(likeness(u))}<h3>${F.name}${u.guard ? ` <small class="gt">${icon('shield')}${u.guard}</small>` : ''}${u.trait ? ` <small>${TRAITS[u.trait].name}</small>` : ''}</h3><p>${u.hp}/${u.max} vie · ${F.mv ? `${F.mv} cases` : 'immobile'} · ${F.dmg} dégâts</p><p>${esc(F.rule)}</p>${u.trait ? `<p>${TRAITS[u.trait].text}</p>` : ''}`; return; }
  const h = G().heroes[u.h];
  box.innerHTML = `<h3>${esc(h.name)}</h3><p><b>${HEROES[h.cls].power}.</b> ${esc(HEROES[h.cls].powerText)}</p>${h.relics.map((r) => `<p><b>${RELICS[r].name}.</b> ${relicText(r, h.cls)}</p>`).join('')}`;
}
const relicText = (r, cls) => `${esc(RELICS[r].text)}${RELICS[r].full && RELICS[r].aff.includes(cls) ? ` ${esc(RELICS[r].full)}` : ''}`;

// --- Exploration -----------------------------------------------------------------------------------------------
let panelKey = '';
const panel = (title, body, cls = '') => { const g = G(), key = `${g.seed}|${g.phase}|${g.depth}|${g.floor?.at}|${g.rising}|${title}|${g.phase === 'reward' ? body.match(/data-h="(\d)/)?.[1] : g.step?.relic ?? ''}`, fresh = key !== panelKey; panelKey = key; if (fresh && g.ended) $('#toasts').innerHTML = ''; document.body.className = 'camp'; for (const t of [...tags.children]) t.remove(); stage.home(g.heroes.map((h) => h.cls), 0.35 + g.light * 0.07, g.ended ? 1 : g.depth); ambience(g.ended ? 1 : g.light / 10, g.ended ? (g.ended.won ? 'victoire' : 'defaite') : 'exploration'); app.innerHTML = `${topbar(title)}${party()}<section class="panel ${cls} ${fresh ? 'new' : ''}">${body}</section>`; frame(); if (fresh) reveal(g); };
/** Ce qu'un écran montre en s'ouvrant : l'éclat des cartes rares, d'un objet, ou de la fin. */
function reveal(g) {
  if (fx.calm.matches) return; fx.pace = 1;
  if (g.phase === 'reward') document.querySelectorAll('.panel .cards .card').forEach((el, i) => { const K = card(el.dataset.ref); if (GRAND.has(K.rar)) setTimeout(() => { const p = middle(el); if (!p) return; const c = HUE[K.rar]; fx.sparks(p, c, K.rar === 'legendaire' ? 54 : 26, { s: 2, ms: 900 }); fx.wave(p, c, p.w * 1.6, 800); fx.motes({ x: p.x, y: p.y + p.w * 0.5 }, c, 24, p.w / 60); sound(K.rar === 'legendaire' ? 'rally' : 'guard'); }, 420 + i * 130); });
  if (g.phase === 'loot') setTimeout(() => { const p = middle($('.panel .relic .pic')); if (p) { fx.motes({ x: p.x, y: p.y + 20 }, '#fff0c4', 26, p.w / 50); fx.sparks(p, '#fff0c4', 24, { s: 1.3, ms: 700 }); } }, 380);
  if (g.phase === 'end' && !g.ended.dawn) setTimeout(() => { const p = middle($('.finale .pic')) ?? heart(); if (g.ended.won) { fx.daybreak(p, 2600); fx.motes(p, '#ffcf8f', 40, 3); } else { fx.choke('#0b0a0d', 2600, 1); fx.smoke(p, '#8d8470', 2.4); } }, 300);
}
const ARCH = 'M10 110V47C10 23 28 9 50 9S90 23 90 47V110Z';
/** Une salle du plan : arche de pierre, avec son illustration si on la connaît, sinon une porte close. */
const arch = (type) => { const art = roomPic(type); return `<svg class="arch" viewBox="0 0 100 114" aria-hidden="true"><clipPath id="arch"><path d="${ARCH}"/></clipPath><path d="${ARCH}" fill="#0b0a0d"/>${type
  ? art ? `<image href="art/${art}.webp" x="-5" y="4" width="110" height="110" preserveAspectRatio="xMidYMid slice" clip-path="url(#arch)"/>` : `<g clip-path="url(#arch)"><path class="mist" d="M0 88q25-16 50 0t50 0v26H0zM0 72q25 14 50 0t50 0"/></g><svg x="22" y="30" width="56" height="56" viewBox="0 0 24 24" class="sigil">${icon(ROOM_ICON[type]).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`
  : `<g clip-path="url(#arch)"><path class="wood" d="M0 0h100v114H0z"/><path class="grain" d="M26 0v114M42 0v114M58 0v114M74 0v114M18 40v30M34 60v28M50 20v26M66 74v26M82 44v34"/><path class="iron" d="M0 44h100M0 88h100"/><path class="nails" d="M18 44h.1M34 44h.1M50 44h.1M66 44h.1M82 44h.1M18 88h.1M34 88h.1M50 88h.1M66 88h.1M82 88h.1"/><circle class="ring-pull" cx="70" cy="67" r="6"/></g>`}<path class="stone" d="${ARCH}"/><path class="joints" d="${ARCH}"/><path class="key" d="M43 2h14l-3 15h-8z"/></svg>`; };
const ROSE = `<svg class="rose" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="33"/><circle r="29"/><path d="M0-46 6-6 46 0 6 6 0 46-6 6-46 0-6-6z"/><path d="M22-22 5-3M22 22 3 5M-22 22-5 3M-22-22-3-5"/></svg>`;
function map() {
  const g = G(), f = g.floor, lead = ours(g.bearer), N = 5;
  const rows = f.rooms.map((r) => Math.floor(r.c / N)), top = Math.min(...rows), h = Math.max(3, Math.max(...rows) - top + 1) + 0.32, X = (c) => ((c % N) + 0.5) * 20, Y = (c) => ((Math.floor(c / N) - top + 0.6) * 100) / h;
  const ways = f.rooms.flatMap((r) => r.doors.map((d) => f.rooms.find((o) => o.c === d)).filter((o) => o && o.c > r.c).map((o) => `<g class="${r.done && o.done ? 'walked' : ''}">${['edge', 'floor', 'slabs'].map((k) => `<line class="${k}" x1="${X(r.c)}" y1="${Y(r.c)}" x2="${X(o.c)}" y2="${Y(o.c)}"/>`).join('')}</g>`)).join(''), here = f.rooms.find((r) => r.c === f.at);
  if (roomPick !== null && !f.rooms.find((r) => r.c === roomPick && r.open)) roomPick = null;
  const p = f.rooms.find((r) => r.c === roomPick);
  const info = p ? `<div class="pick ${roomPic(p.type) ? 'seen' : ''}">${roomPic(p.type) ? pic(roomPic(p.type)) : ''}<p>${p.type ? `<b>${lair(p.type, g.depth).name}.</b> ${p.fled ? 'Les ennemis que vous avez fuis y sont encore.' : roomHint(p.type)}` : p.sign ? `Derrière cette porte : <b>${p.sign}</b>.` : 'Aucun bruit, aucune odeur. Rien ne dit ce qu’il y a derrière.'}${!lead && f.wishes[own()[0]] === p.c ? ` C’est ton avis. ${esc(first(g.heroes[g.bearer].name))} décide.` : ''}</p>${lead ? `<div class="row"><button class="main" data-do="go">Entrer <small>${p.visited ? 'gratuit' : g.light ? '1 braise' : '+2 ombres'}</small></button>${p.type ? '' : `<button data-do="peek" ${g.light ? '' : 'disabled'}>Éclairer la porte <small>1 braise</small></button>`}</div>` : ''}</div>` : `<div class="pick"><p>${lead ? 'Tu portes la lanterne. Choisis une porte.' : `${esc(first(g.heroes[g.bearer].name))} porte la lanterne et choisit la porte. Touche celle que tu préfères : ton portrait s’y affichera pour tout le monde.`}</p>${g.curses.length ? `<p class="curse">À l’œuvre : ${g.curses.map((c) => SCHEMES[c].name).join(', ')}.</p>` : ''}</div>`;
  const hand = lead && g.heroes.length > 1 ? `<div class="row give"><span>Confier la lanterne à</span>${g.heroes.map((x, i) => (i === g.bearer ? '' : `<button data-bearer="${i}">${esc(first(x.name))}</button>`)).join('')}</div>` : '';
  panel(`<b>${FLOORS[g.depth].name}</b><span>${g.treasure} vestige${g.treasure > 1 ? 's' : ''}${g.gloom ? ` · <button class="link" data-do="gloom">Ténèbres ${g.gloom}</button>` : ''}</span>`, `<div class="map" style="--h:${h};--x:${X(here.c)}%;--y:${Y(here.c)}%">${ROSE}<svg class="ways" viewBox="0 0 100 100" preserveAspectRatio="none">${ways}</svg>${f.rooms.map((r) => `<button class="room ${r.done ? 'done' : ''} ${r.open ? 'open' : ''} ${f.at === r.c ? 'at' : ''} ${roomPick === r.c ? 'on' : ''} ${r.type ?? 'veiled'}" style="left:${X(r.c)}%;top:${Y(r.c)}%" ${r.open ? `data-room="${r.c}"` : 'disabled'}>${arch(r.type)}${f.at === r.c ? pic('lanterne', 'here') : ''}<span>${r.type ? lair(r.type, g.depth).name : r.sign ?? '…'}</span>${r.open && f.wishes.includes(r.c) ? `<span class="fans">${fans(f.wishes, r.c)}</span>` : ''}</button>`).join('')}</div>${info}${hand}`, 'wide');
}
const roomHint = (t) => ({ combat: 'Des ennemis, et une carte à gagner.', elite: 'Un ennemi d’élite. Une carte et un objet unique à gagner.', brasero: '+4 braises.', evenement: 'Une rencontre, et un choix à faire.', coffre: 'Un objet unique, le plus souvent sans combat.', bivouac: 'Pour se soigner, affûter ou oublier une carte. Il ne sert qu’une fois.', precedent: 'Quelqu’un d’une autre expédition. Avec 4 braises ou plus en entrant, vous verrez à qui vous avez affaire. En dessous, il vous attaque.', gardien: FLOORS[G().depth].lairHint })[t] ?? '';

function reward() {
  const s = G().step, h = own().find((i) => !s.done[i]);
  if (h === undefined) return panel(`<b>${esc(s.title)}</b>`, `<h2>${esc(s.title)}</h2>${quorum((i) => s.done[i], (i) => (s.took?.[i] === 'none' ? 'ne rien prendre' : s.picks[i]?.[s.took?.[i]] ? card(s.picks[i][s.took[i]]).name : null))}`);
  panel(`<b>${esc(s.title)}</b>`, `<h2>${esc(s.title)}</h2><p>Pour ${esc(G().heroes[h].name)}. Son deck compte ${G().heroes[h].size} cartes.</p><div class="cards">${s.picks[h].map((c, i) => cardHtml(c, { attrs: `data-take="${i}" data-h="${h}"` })).join('')}</div><div class="row"><button data-take="none" data-h="${h}">Ne rien prendre</button><button class="quiet" data-list="${h}">Revoir son deck</button></div>${quorum((i) => s.done[i], (i) => (s.took?.[i] === 'none' ? 'ne rien prendre' : s.picks[i]?.[s.took?.[i]] ? card(s.picks[i][s.took[i]]).name : null))}`);
}
const relicCard = (id) => `<div class="relic">${pic(`r-${id}`)}<h3>${RELICS[id].name}</h3><p>${esc(RELICS[id].text)}</p>${RELICS[id].full ? `<p class="aff"><b>${RELICS[id].aff.map((c) => first(HEROES[c].name)).join(', ')} :</b> ${esc(RELICS[id].full)}</p>` : '<p class="aff">Sans affinité.</p>'}</div>`;
function loot() {
  const g = G(), s = g.step, h = own().find((i) => !s.votes[i]);
  if (g.solo) return panel('<b>Butin</b>', `<h2>Qui le prend ?</h2>${relicCard(s.relic)}<div class="row">${g.heroes.map((x, i) => `<button class="main" data-give="${i}">${esc(first(x.name))}</button>`).join('')}</div>`);
  if (h === undefined) return panel('<b>Butin</b>', `<h2>Un objet unique</h2>${relicCard(s.relic)}${quorum((i) => s.votes[i], (i) => ({ need: 'Besoin', greed: 'Cupidité', pass: 'ne pas prendre' })[s.votes[i]])}`);
  const need = RELICS[s.relic].aff.includes(g.heroes[h].cls);
  panel('<b>Butin</b>', `<h2>Un objet unique</h2>${relicCard(s.relic)}<div class="row votes"><button class="main" data-loot="need" data-h="${h}" ${need ? '' : 'disabled'}>Besoin <small>${need ? 'prioritaire' : 'pas pour ta classe'}</small></button><button data-loot="greed" data-h="${h}">Cupidité <small>+1 ombre si tu gagnes</small></button><button data-loot="pass" data-h="${h}">Ne pas prendre</button></div>${g.heroes[h].grudge ? `<p>Rancune : +${g.heroes[h].grudge * 2} à ton jet.</p>` : ''}${quorum((i) => s.votes[i], (i) => ({ need: 'Besoin', greed: 'Cupidité', pass: 'ne pas prendre' })[s.votes[i]])}`);
}
/** Ce choix donne assez d'ombres pour déclencher le Dessein : on prévient avant. */
const doom = (text) => { const g = G(), n = +(/donjon gagne (\d)/.exec(text)?.[1] ?? 0); return n && g.shadow + n >= schemeCost(g, g.scheme) && !g.curses.includes(g.scheme) ? `<span class="doom">${pic(schemePic(g.scheme))}<span>${/Si tous|si personne/.test(text) ? 'Peut déclencher' : 'Déclenche'} <b>${SCHEMES[g.scheme].name}</b>. ${esc(SCHEMES[g.scheme].text)}</span></span>` : ''; };
function event() {
  const g = G(), s = g.step, E = EVENTS[s.id], h = E.secret ? own().find((i) => !s.votes[i]) : ours(g.bearer) ? g.bearer : undefined;
  const me = E.secret || h !== undefined ? undefined : own()[0], wish = s.wishes ?? [];
  const votes = E.secret ? quorum((i) => s.votes[i], (i) => E.options.find(([k]) => k === s.votes[i])?.[1]) : '', body = h === undefined ? (E.secret ? votes : `<p>${esc(first(g.heroes[g.bearer].name))} porte la lanterne et décide. Touche le choix que tu préfères : ton portrait s’y affichera pour tout le monde.</p>`) : `<p>${E.secret ? `${esc(first(g.heroes[h].name))} choisit en secret.` : `Tu portes la lanterne, tu décides.${g.solo ? '' : ' Les portraits montrent ce que les autres préfèrent.'}`}</p>`;
  panel(`<b>${E.name}</b>`, `${lead(`e-${s.id}`, `<h2>${E.name}</h2><p class="tale">${esc(E.text)}</p>`)}${body}<div class="opts">${E.options.map(([k, n, d]) => `<button ${me === undefined ? `data-choose="${k}" data-h="${h}" ${h === undefined ? 'disabled' : ''}` : `data-wish="${k}" data-h="${me}" aria-pressed="${wish[me] === k}"`}><b>${esc(n)}</b><span>${esc(d)}</span>${doom(d)}<span class="fans">${fans(wish, k)}</span></button>`).join('')}</div>${E.secret && h !== undefined ? votes : ''}`);
}
const SELF = () => local.get('vp-name')?.trim();
/** Le corps d'un Précédent : le Porteur décide, les autres montrent ce qu'ils préfèrent. */
function grave() {
  const g = G(), s = g.step, T = s.soul, lead = ours(g.bearer), me = lead ? undefined : own()[0], name = esc(first(T.name)), mine = T.player && T.player === M.seats[M.me]?.name;
  const tale = mine ? `La lanterne accroche une semelle, puis une main. C’est ${name}. Tu connais ce nœud sur le sac : c’est le tien.` : `La lanterne accroche une semelle, puis une main. C’est ${name}${T.player ? `, de l’expédition de ${esc(T.player)}` : ''}. Le sac est encore fermé, avec le même nœud que les vôtres.`;
  const go = (k) => (lead ? `data-grave="${k}"` : `data-wish="${k}" data-h="${me}" aria-pressed="${s.wishes[me] === k}"`);
  const opts = [['prendre', 'Prendre une de ses cartes', 'Un héros l’ajoute à son deck, même si elle n’est pas de sa classe. Le donjon gagne 3 ombres.', !s.cards.length], ['veiller', 'Veiller un moment', '1 braise. Chacun regagne 5 points de vie, et la prochaine chute du groupe n’aura pas lieu.', g.light < 1], ['reveiller', 'Dire son nom tout haut', `${name} se lève et vous attaque. En cas de victoire, chacun peut prendre une de ses cartes.`]];
  const pickOne = lead && gravePick, c = gravePick?.i;
  panel('<b>Une voix connue</b>', `<div class="lead body">${pic(`f-${T.cls}`, 'shade')}<div><h2>${esc(T.name)}</h2><p class="tale">${tale}</p>${epitaph(T, esc)}</div></div>${pickOne
    ? `<div class="row ask"><h3>${c === null ? 'Quelle carte prendre ?' : `Qui prend « ${esc(card(s.cards[c]).name)} » ?`}</h3>${c === null ? '' : g.heroes.map((h, i) => `<button class="main" data-grave-to="${i}">${esc(first(h.name))}</button>`).join('')}<button data-grave="back">Retour</button></div><div class="cards">${s.cards.map((r, i) => cardHtml(r, { attrs: `data-gcard="${i}"`, cls: c === i ? 'sel' : '' })).join('')}</div>`
    : `<p>${lead ? `Tu portes la lanterne, tu décides.${g.solo ? '' : ' Les portraits montrent ce que les autres préfèrent.'}` : `${esc(first(g.heroes[g.bearer].name))} porte la lanterne et décide. Touche le choix que tu préfères : ton portrait s’y affichera pour tout le monde.`}</p><div class="opts">${opts.map(([k, n, d, off]) => `<button ${go(k)} ${off ? 'disabled' : ''}><b>${n}</b><span>${d}</span>${doom(d)}<span class="fans">${fans(s.wishes, k)}</span></button>`).join('')}</div>`}`, pickOne ? 'wide' : '');
}
function camp() {
  const g = G(), s = g.step, l = own().filter((i) => !s.ready[i]), h = l.includes(campPick?.h) ? campPick.h : l[0];
  if (h === undefined) return panel('<b>Bivouac</b>', `<h2>Bivouac</h2>${quorum((i) => s.ready[i], () => 'repartir')}`);
  const H = g.heroes[h], cost = s.acted[h] ? ' <small>1 braise</small>' : '', what = campPick?.h === h ? campPick.what : null;
  const deck = what ? `<div class="row ask"><h3>${what === 'hone' ? 'Quelle carte affûter ?' : 'Quelle carte oublier ?'}</h3><button data-camp="back">Retour</button></div><div class="cards small">${H.deck.map((c, i) => (what === 'hone' ? (c.endsWith('+') || card(c).dead ? '' : cardHtml(`${c}+`, { attrs: `data-deckcard="${i}"` })) : cardHtml(c, { attrs: `data-deckcard="${i}"` }))).join('')}</div>` : `<div class="opts camp-do">
      ${g.heroes.map((x, i) => (x.hp < x.max ? `<button data-rest="${i}"><b>Soigner ${esc(first(x.name))}${cost}</b><span>${x.hp} → ${Math.min(x.max, x.hp + campHeal(g))} vie</span></button>` : '')).join('')}
      <button data-camp="hone"><b>Affûter une carte${cost}</b><span>Elle devient plus forte pour toute l’expédition.</span></button><button data-camp="forget" ${H.deck.length > 8 ? '' : 'disabled'}><b>Oublier une carte${cost}</b><span>Retire une carte faible, ou une Blessure.</span></button>${g.depth > 3 ? '' : `<button data-camp="watch"><b>Veiller${cost}</b><span>Le donjon abandonne « ${SCHEMES[g.scheme].name} » et change de Dessein.</span></button>`}</div><button class="main" data-camp="leave">${esc(first(H.name))} a fini</button>`;
  panel('<b>Bivouac</b>', `${lead(what ? '' : 'x-bivouac', `<h2>${g.depth > 3 ? 'Sur la corniche' : 'Bivouac'}</h2>${g.depth > 3 ? '<p class="tale">Un dernier feu, à l’abri du bord. Après, c’est le soleil.</p>' : ''}<p>${esc(H.name)} : ${s.acted[h] ? 'une action de plus coûte 1 braise.' : 'une action offerte.'}</p>${what ? '' : quorum((i) => s.ready[i], () => 'repartir')}`)}${deck}`, what ? 'wide' : '');
}
function climb() {
  const g = G(), s = g.step, mine = ours(g.bearer), name = esc(first(g.heroes[g.bearer].name)), here = FLOORS[g.depth], more = g.shadow > 1 ? ` Le donjon dépense ses ${g.shadow} ombres pour vous envoyer plus d’ennemis.` : '';
  const way = `Vous retraversez une salle déjà vue. Une herse ferme la sortie : chaque héros peut la lever d’un cran par manche, pour 1 PA. D’autres ennemis arriveront pendant ce temps. À la fin de la 6e manche, l’obscurité blesse tout le monde.${more}`;
  if (s.down) {
    const deep = g.depth === 3, stairs = deep ? here.deep : here.stairs;
    const me = mine ? undefined : own()[0], wish = s.wishes, go = (k) => (mine ? `data-do="${k}"` : `data-wish="${k}" data-h="${me}" aria-pressed="${wish[me] === k}"`);
    return panel(deep ? '<b>Le trou</b>' : '<b>L’escalier</b>', `${lead(deep ? 'x-trou' : 'x-escalier', `<h2>${stairs.title}</h2><p class="tale">${stairs.text}</p>`)}<p>${mine ? `Tu portes la lanterne, tu décides.${g.solo ? '' : ' Les portraits montrent ce que les autres préfèrent.'}` : `${name} porte la lanterne et décide. Touche le choix que tu préfères : ton portrait s’y affichera pour tout le monde.`}</p>
      <div class="opts stairs"><button ${go('descend')}><b>${stairs.go}</b><span>Chaque héros regagne un tiers de sa vie. ${stairs.gain}</span><span class="fans">${fans(wish, 'descend')}</span></button><button ${go('climb')}><b>Remonter</b><span>${['Une salle', 'Deux salles', 'Trois salles'][g.depth - 1]} à retraverser, puis la sortie, avec ${g.treasure} vestige${g.treasure > 1 ? 's' : ''}.</span><span class="fans">${fans(wish, 'climb')}</span></button></div>
      <p class="hint">Si personne ne rentre, la moitié des vestiges est perdue.${more}</p>`);
  }
  const { title: h, text: t } = g.rising ? here.back : here.stairs;
  panel('<b>Le seuil de l’étage</b>', `${lead('x-remontee', `<h2>${h}</h2><p class="tale">${t}</p>`)}<p>${way}</p>${mine ? '<button class="main big" data-do="climb">Remonter</button>' : `<p class="wait">${name} ouvre la marche.</p>`}`);
}
function end() {
  const g = G(), e = { graves: [], tombs: [], ...g.ended }, s = g.stats, R = inscribe(), page = reg.runs.findIndex((r) => r.id === (g.seed >>> 0).toString(36));
  if (e.dawn) return dawn(g, e, R, page);
  panel('<b>Fin de l’expédition</b>', `<div class="lead finale">${pic(e.won ? 'x-victoire' : 'x-defaite', 'last')}<div><h2>${e.won ? (e.lost.length ? 'Certains sont remontés' : 'Vous êtes remontés') : 'Personne n’est remonté'}</h2>
    <p class="tale">${e.won ? e.depth > 2 ? 'Vous posez la lanterne sur la place. La braise d’en bas ne baisse pas. Au matin, on distingue les toits depuis le seuil des maisons, et personne n’a rien allumé.' : 'Dehors, une lumière rouge traîne au ras de l’horizon. On n’en avait plus vu depuis la chute du soleil.' : 'La lanterne est restée dans l’escalier. Au village, on attendra trois jours avant de rayer vos noms.'}</p></div></div>
    <dl class="tally"><div><dt>Vestiges</dt><dd>${e.treasure}</dd></div><div><dt>Braises rapportées</dt><dd>${e.won ? e.light : 0}</dd></div><div><dt>Étage atteint</dt><dd>${e.depth ?? 1}</dd></div><div><dt>Salles</dt><dd>${s.rooms}</dd></div><div><dt>Ennemis tués</dt><dd>${s.kills}</dd></div><div><dt>Cartes jouées</dt><dd>${s.cards}</dd></div><div><dt>Desseins subis</dt><dd>${s.schemes}</dd></div></dl>
    ${page >= 0 ? `<section class="written"><p><b>${nth(reg.count - page)} expédition au Registre.</b> ${R.gained ? `Tu y gagnes ${plural(R.gained, 'vestige')}, et tu en as maintenant ${reg.vestiges}.${g.gloom && R.fresh ? ` Le palier ${g.gloom} des Ténèbres y compte pour ${g.gloom * 10} % de plus.` : ''}` : ''}</p>${gainsOf(R)}${e.graves.map((d) => `<div class="stayed">${pic(`h-${d.cls}`)}<div><p><b>${esc(d.name)}</b>${d.player ? ` <small>${esc(d.player)}</small>` : ''}</p>${epitaph(d, esc)}</div></div>`).join('')}${e.graves.length ? '<p>Une autre expédition les retrouvera peut-être.</p>' : ''}<button class="quiet" data-do="registry">Ouvrir le Registre</button></section>` : ''}
    ${!e.graves.length && e.lost.concat(s.deaths.map((d) => d.name)).length ? `<p>Restés en bas : ${[...new Set(e.lost.concat(s.deaths.map((d) => d.name)))].map(esc).join(', ')}.</p>` : ''}
    ${M.me === 0 ? '<button class="main big" data-do="again">Repartir avec le même groupe</button>' : '<p class="wait">L’hôte peut relancer une expédition.</p>'}<button class="quiet" data-do="leave">Quitter la table</button>`);
}

/** Il fait jour. Une fin à part : le soleil se lève sur le village, avec tous ceux qui sont remontés. */
function dawn(g, e, R, page) {
  const kin = [...new Map([...e.dawn.names.map((n) => ({ ...n, id: `${n.name}|${n.player}` })), ...(R.home ?? []).map((h) => ({ name: h.name, player: h.player, cls: h.cls, id: `${h.name}|${h.player}` }))].map((n) => [n.id, n])).values()], s = g.stats, fell = new Set(s.deaths.map((d) => d.name));
  document.body.className = 'camp aurore'; for (const t of [...tags.children]) t.remove(); ambience(1, 'aube');
  horizon.show({ mode: 'dawn', crowd: [...kin.slice(0, Math.ceil(kin.length / 2)).map((n) => ({ cls: n.cls, ghost: true })), ...g.heroes.map((h) => ({ cls: h.cls })), ...kin.slice(Math.ceil(kin.length / 2)).map((n) => ({ cls: n.cls, ghost: true }))] });
  const fresh = app.querySelector('.risen') ? 'still' : '', row = (cls, name, player, ghost) => `<li class="${ghost ? 'ghost' : ''}">${pic(`h-${cls}`)}<b>${esc(first(name))}</b><small>${esc(player || (ghost ? 'première expédition' : ''))}</small></li>`;
  app.innerHTML = `<section class="risen ${fresh}"><h1>Il fait jour</h1><div class="after">
    <p class="tale">Vous êtes sortis par la place du village, au milieu des étals. Il faisait jour. Une femme a retiré sa lampe de la fenêtre, l’a regardée, et l’a rangée dans un tiroir.${e.dawn.kin ? '' : ' Vous vous êtes comptés deux fois. Il ne manquait personne.'}</p>
    <h2>Remontés avec vous</h2><ul class="crowd">${g.heroes.map((h) => row(h.cls, h.name, M.seats[h.seat]?.name ?? h.player, false)).join('')}${kin.map((n) => row(n.cls, n.name, n.player, true)).join('')}</ul>${fell.size ? `<p>${[...fell].map((n) => esc(first(n))).join(', ')} : tombés en route, et debout ce matin.</p>` : ''}
    <dl class="tally"><div><dt>Morts ralliés</dt><dd>${e.dawn.day}<small>/4</small></dd></div><div><dt>Vestiges</dt><dd>${e.treasure}</dd></div><div><dt>Salles</dt><dd>${s.rooms}</dd></div><div><dt>Ennemis tués</dt><dd>${s.kills}</dd></div><div><dt>Cartes jouées</dt><dd>${s.cards}</dd></div><div><dt>Desseins subis</dt><dd>${s.schemes}</dd></div></dl>
    ${page >= 0 ? `<section class="written"><p><b>${nth(reg.count - page)} expédition au Registre.</b> ${R.gained ? `Tu y gagnes ${plural(R.gained, 'vestige')}, et tu en as maintenant ${reg.vestiges}. Plus personne n’est inscrit en bas.` : ''}</p>${gainsOf(R)}</section>` : ''}
    <div class="row">${M.me === 0 ? '<button class="main big" data-do="again">Repartir avec le même groupe</button>' : '<p class="wait">L’hôte peut relancer une expédition.</p>'}<button class="quiet" data-do="registry">Ouvrir le Registre</button><button class="quiet" data-do="leave">Quitter la table</button></div></div></section>`;
}
/** Ce que l'expédition ouvre ou rapporte au Registre : palier, exploits, et le trou sous l'Allumeur. */
const gainsOf = (R) => `${R.opened ? `<p class="opened"><b>Ténèbres ${R.opened}, ${GLOOM[R.opened - 1].name}.</b> ${GLOOM[R.opened - 1].text} Ce palier est ouvert pour la prochaine fois.</p>` : ''}${R.feats.includes('couchant') ? '<p class="opened hole"><b>Une corde dans le trou.</b> Là où se tenait l’Allumeur, le sol était percé. En remontant, vous avez senti une corde sous la cire. La prochaine fois, vous pourrez y descendre.</p>' : ''}${R.feats.length ? `<ul class="feats">${R.feats.map((k) => `<li class="on">${icon('candle')}<div><b>${FEATS[k].name}</b><span>${FEATS[k].text}</span></div></li>`).join('')}</ul>` : ''}`;

// --- Récits et dés, par-dessus le reste ----------------------------------------------------------------------------
function scene() {
  const s = scenes[0];
  if (!s) { if (!M?.duel) over.innerHTML = ''; return; }
  if (over.dataset.now === String(s.uid ??= Math.random())) return;
  over.dataset.now = s.uid;
  const next = '<button class="main" data-do="next">Continuer</button>';
  if (s.kind === 'tale') { const v = s.votes ? `<ul class="said">${s.votes.map((k, i) => `<li><b>${esc(first(s.names[i]))}</b> ${esc(k)}</li>`).join('')}</ul>` : ''; over.innerHTML = `<div class="veil"><section class="sheet ${s.dark ? 'dark' : ''}" role="dialog">${s.dark ? '<p class="lab">Le donjon agit</p>' : ''}${(s.cls && !TALE_PIC[s.title] ? shadeLead : lead)(TALE_PIC[s.title] ?? (s.cls && `f-${s.cls}`), `<h2>${esc(s.title)}</h2><p class="tale">${esc(s.text)}</p>`)}${v}${next}</section></div>`; } else {
    const say = { need: 'Besoin', greed: 'Cupidité', pass: 'Ne pas prendre' };
    const who = s.winner === null ? 'Personne n’en veut. Le groupe en tire 1 vestige.' : `${esc(s.names[s.winner])} l’emporte${s.mode === 'greed' ? ' par Cupidité, et le donjon gagne 1 ombre' : ''}.`;
    over.innerHTML = `<div class="veil"><section class="sheet" role="dialog">${relicCard(s.relic)}${s.votes ? `<ul class="said">${s.votes.map((k, i) => `<li><b>${esc(first(s.names[i]))}</b> ${say[k]}</li>`).join('')}</ul>` : ''}<div class="dice"></div><p class="res" hidden>${who}</p>${next}</section></div>`;
    roll(s);
  }
}
async function roll(s) {
  const box = $('.dice', over), res = $('.res', over), d20 = (n) => `<svg viewBox="-50 -50 100 100" class="d20"><path d="M0-46L40-23V23L0 46-40 23V-23zM0-46L-24-14H24zM-24-14L0 28 24-14M-40-23L-24-14-40 23 0 28 40 23 24-14 40-23M0 28V46"/><text y="6">${n}</text></svg>`;
  for (const r of s.rolls ?? []) {
    sound('dice');
    const end = performance.now() + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1100);
    while (performance.now() < end && box.isConnected) { box.innerHTML = r.map((x) => `<div class="die roll">${d20(1 + Math.floor(Math.random() * 20))}<b>${esc(first(s.names[x.h]))}</b></div>`).join(''); await wait(70); }
    const top = Math.max(...r.map((x) => x.sum));
    box.innerHTML = r.map((x) => `<div class="die ${x.sum === top ? 'win' : ''}">${d20(x.d)}<b>${esc(first(s.names[x.h]))}</b>${x.g ? `<small>+${x.g} Rancune = ${x.sum}</small>` : ''}</div>`).join('');
    await wait(r.filter((x) => x.sum === top).length > 1 ? 1300 : 500);
  }
  if (res.isConnected) { res.hidden = false; const p = s.winner !== null && middle($('.relic .pic', over)); if (p && !fx.calm.matches) { const old = fx.cv.style.zIndex; fx.cv.style.zIndex = 20; fx.pace = 1; fx.wave(p, '#fff0c4', 190, 700); fx.sparks(p, '#fff0c4', 36, { s: 1.8, ms: 800 }).then(() => { fx.cv.style.zIndex = old; }); } }
}

// --- Rendu et cadrage -------------------------------------------------------------------------------------------------
function render() {
  document.documentElement.dataset.depth = M?.game && !M.game.ended ? M.game.depth : 1;
  if (!M) return home();
  const dawn = M.game?.phase === 'end' && M.game.ended?.dawn; stage.asleep = !!dawn; if (M.game && !dawn) horizon.hide(); if (M.game) horizon.slide(0);
  if (!M.game) { scenes.length = 0; return lobby(); }
  ({ map, combat, reward, loot, event, grave, camp, climb, end }[G().phase])();
  scene();
}
/** Le panneau d'effets s'ouvre à côté du cadre de son héros, ou dessous sur téléphone. */
function placeEffects() {
  const box = $('.effects', app), li = box && $(`.party [data-hero="${fxOpen}"]`, app)?.getBoundingClientRect();
  if (!li) return;
  if (innerWidth < 760) { box.style.top = `${li.bottom + 31}px`; return; }
  box.style.left = `${li.right + 32}px`; box.style.top = `${Math.max(12, Math.min(li.top, innerHeight - 12 - box.offsetHeight))}px`;
}
function frame() {
  placeEffects();
  const w = innerWidth, h = innerHeight, b = (s) => $(s, app)?.getBoundingClientRect(), c = document.body.className;
  if (c === 'fight') { const t = b('.table'), p = b('.party'), tall = w < 760; const roomy = w >= 1200; stage.frame({ head: tall ? ($('.score', app) ? 2.5 : G()?.combat?.posts?.length ? 3.4 : G()?.combat?.sun !== undefined ? 3 : 1.6) : G()?.depth > 1 ? 1.5 : 1, top: tall ? (b('.foes')?.bottom ?? p.bottom + 32) + ($('.score', app) ? 60 : 6) : roomy || $('.score', app) ? b('.where').bottom + 18 : b('.hud').bottom + 6, bottom: h - t.top - (tall ? -4 : 16), left: tall ? 0 : p.right + 26, right: tall ? 0 : Math.max(120, w - (b('.foes')?.left ?? w) + 16) }); } else if (c === 'camp') stage.frame(w < 900 && h > 520 ? { top: b('.party').bottom, bottom: h * 0.66, left: 0, right: 0 } : { top: 70, bottom: 30, left: 0, right: w * 0.56 });
  else if (c === 'home') stage.frame(w < 900 ? { top: 0, bottom: h * 0.62, left: 0, right: 0 } : { top: 40, bottom: 40, left: w * 0.4, right: 0 });
  else stage.frame({ top: 0, bottom: 0, left: 0, right: 0 });
}
addEventListener('resize', () => { if (M || app.children.length) frame(); });

// --- Détail d'une carte : rester immobile dessus remplit un rond, puis ouvre sa fiche ------------------------------------
const ring = document.createElement('div'), sheet = document.createElement('section');
ring.className = 'ring'; ring.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" pathLength="100" class="go"/></svg>';
sheet.className = 'sheet-card'; ring.popover = sheet.popover = 'manual'; document.body.append(ring, sheet); // « popover » : passe aussi au-dessus d'une boîte de dialogue
let dwell = null, detail = null; // { el, x, y, touch, timer, run } pendant le rond, { el, touch } une fois la fiche ouverte
function halt() { if (!dwell) return; clearTimeout(dwell.timer); dwell.run?.cancel(); dwell = null; if (ring.matches(':popover-open')) ring.hidePopover(); }
function shut() { if (!detail) return; detail = null; sheet.hidePopover(); }
function watch(el, x, y, touch = false) {
  halt();
  const d = dwell = { el, x, y, touch };
  d.timer = setTimeout(() => {
    ring.showPopover(); ring.style.transform = `translate(${x}px,${y - (touch ? 64 : 0)}px)`;
    d.run = $('.go', ring).animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: touch ? 450 : 850, fill: 'forwards' });
    d.run.onfinish = () => { halt(); if (el.isConnected) open(el, touch); };
  }, 220);
}
function open(el, touch) {
  const ref = el.dataset.ref, K = card(ref), C = G()?.combat, inHand = el.closest('.hand') && C, u = inHand && unit(C, `h${cur}`), E = explain(ref, u?.cls ?? K.cls), why = u && canPlay(sim(), u, ref);
  const live = (k) => (u && k === 'relay' ? `<em class="${u.relay ? 'yes' : ''}">${u.relay ? 'actif maintenant' : 'inactif pour l’instant'}</em>` : '');
  sheet.innerHTML = `<div class="big ${K.rar}">${pic(K.id)}<span class="cost">${K.dead ? '✕' : K.cost}</span></div><div class="say"><h2>${esc(K.name)}${ref.endsWith('+') ? ' <em>affûtée</em>' : ''}</h2>
    <p class="meta"><span>${K.dead ? 'Injouable' : `${K.cost} PA`}</span>${K.dead ? '' : `<span>${E.aim}</span>`}<span>${E.owner}</span><span class="r ${K.rar}">${RAR[K.rar]}</span></p><p class="main">${strong(fill(ref, K.text))}</p>${why && !K.dead ? `<p class="why">${esc(why)}</p>` : ''}
    ${E.lines.map((l) => `<div class="l ${l.k}">${icon(l.icon)}<div><p><b>${l.name} :</b> ${strong(l.effect)} ${live(l.k)}</p><p class="how">${esc(l.text)}</p></div></div>`).join('')}
    ${E.words.length ? `<dl>${E.words.map((w) => `<div><dt>${icon(w.icon)}${esc(w.name)}</dt><dd>${esc(w.text)}</dd></div>`).join('')}</dl>` : ''}${E.better ? `<p class="better"><b>Affûtée au bivouac :</b> ${strong(E.better)}</p>` : ''}</div>`;
  detail = { el, touch }; sheet.classList.toggle('touch', touch); sheet.showPopover(); sheet.scrollTop = 0; sound('card');
  // À côté de la carte si la place le permet : au-dessus, à droite, à gauche, en dessous. Sinon, au centre.
  const r = el.getBoundingClientRect(), w = sheet.offsetWidth, h = sheet.offsetHeight, m = 12, X = (x) => Math.max(m, Math.min(innerWidth - w - m, x)), Y = (y) => Math.max(m, Math.min(innerHeight - h - m, y)), mid = [X(r.left + r.width / 2 - w / 2), Y(r.top + r.height / 2 - h / 2)];
  const [x, y] = touch ? [X(innerWidth / 2 - w / 2), Y(innerHeight / 2 - h / 2)] : r.top - h - 2 * m > 0 ? [mid[0], r.top - h - m] : r.right + w + 2 * m < innerWidth ? [r.right + m, mid[1]] : r.left - w - 2 * m > 0 ? [r.left - w - m, mid[1]] : r.bottom + h + 2 * m < innerHeight ? [mid[0], r.bottom + m] : [mid[0], Y(r.top - h - m)];
  sheet.style.left = `${x}px`; sheet.style.top = `${y}px`;
}
document.addEventListener('pointermove', (ev) => {
  const el = ev.target.closest?.('.card[data-ref]') ?? null;
  if (ev.pointerType !== 'mouse') { if (dwell && Math.hypot(ev.clientX - dwell.x, ev.clientY - dwell.y) > 9) halt(); return; }
  if (detail) { if (el === detail.el) return; shut(); }
  if (dwell?.el === el && Math.hypot(ev.clientX - dwell.x, ev.clientY - dwell.y) < 3) return; // un tremblement n'est pas un mouvement
  halt(); if (el && !ev.buttons) watch(el, ev.clientX, ev.clientY);
});
let swallow = false; // l'appui long ne doit pas aussi jouer la carte
document.addEventListener('pointerdown', (ev) => {
  halt();
  if (detail) { if (detail.touch) return; shut(); }
  swallow = false;
  const el = ev.pointerType !== 'mouse' && ev.target.closest('.card[data-ref]');
  if (el) watch(el, ev.clientX, ev.clientY, true);
}, true);
for (const e of ['pointerup', 'pointercancel']) document.addEventListener(e, () => { halt(); if (detail?.touch && !detail.ready) { detail.ready = true; swallow = true; setTimeout(() => { swallow = false; }, 90); } }, true);
document.addEventListener('click', (ev) => { if (swallow) { swallow = false; ev.preventDefault(); ev.stopPropagation(); } else if (detail?.touch) { shut(); ev.preventDefault(); ev.stopPropagation(); } }, true);
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.card')) ev.preventDefault(); });
document.addEventListener('scroll', (ev) => { if (ev.target !== sheet) { halt(); shut(); } }, true);
addEventListener('keydown', () => { halt(); shut(); }, true);
new MutationObserver(() => { if (dwell && !dwell.el.isConnected) halt(); if (detail && !detail.el.isConnected) shut(); }).observe(document.body, { childList: true, subtree: true });

// --- Commandes -----------------------------------------------------------------------------------------------------------
function openBook(html) { book.innerHTML = `<form method="dialog"><button class="x" aria-label="Fermer">✕</button></form>${html}`; if (!book.open) book.showModal(); book.scrollTop = 0; }
const deckHtml = (l, h) => `<div class="cards small">${l.map((c) => cardHtml(c, { tag: 'div', from: giftOf(h, c) })).join('')}</div>`;
/** Qui a légué cette carte à ce héros ? */
const giftOf = (h, ref) => h?.gifts?.find((g) => g.ref === ref.replace('+', ''))?.from ?? '';
const DO = {
  gloom: () => { const n = (M?.game ? G().gloom : M?.gloom) ?? 0; openBook(`<div class="ledger"><h2>${n ? `Ténèbres, palier ${n}` : 'Les Ténèbres'}</h2><p>${n ? 'Les règles éclairées s’appliquent à cette expédition.' : 'Chaque palier ajoute sa règle à toutes celles d’avant.'}</p>${gloomList(n, Math.max(n, M?.reach ?? 0, reg.gloom))}</div>`); },
  registry: () => { regDraft = ''; regAsked = null; openLedger(reg.runs.length ? tab : 'runs'); },
  regCopy: async () => { const code = toCode(reg); try { await navigator.clipboard.writeText(code); toast('Code copié. Garde-le en lieu sûr.'); } catch { regDraft = code; openLedger('runs'); $('#regcode')?.select(); } },
  regRead: () => { regDraft = $('#regcode').value.trim(); const r = fromCode(regDraft); if (!r) return toast('Ce code n’est pas lisible. Il doit commencer par VEPRE1 et être complet.', 'bad'); regAsked = { ...r, was: reg.count }; openLedger('runs'); },
  regReplace: () => { const r = fromCode(regDraft); if (r) { keepReg(r); if (M && !M.game) bequeath(); } regDraft = ''; regAsked = null; openLedger('runs'); toast('Registre repris.'); if (!M) home(); else if (!M.game) lobby(); },
  regCancel: () => { regDraft = ''; regAsked = null; openLedger('runs'); },
  rules: () => openBook((RULES + (reg.feats.includes('couchant') || G()?.depth === 4 ? SUN_RULES : '')).replace(/« | (?=[»:;!?])/g, (m) => m.replace(' ', '\u00a0'))),
  sound: () => openBook(`<h2>Le son</h2>${[['fx', 'Bruitages'], ['music', 'Musique']].map(([k, n]) => `<label class="vol">${n}<input type="range" min="0" max="1" step="0.05" value="${levels[k]}" data-vol="${k}"></label>`).join('')}`),
  scheme: () => { const g = G(), s = { ...SCHEMES[g.scheme], cost: schemeCost(g, g.scheme) }; openBook(`${lead(schemePic(g.scheme), `<h2>${s.name}</h2><p>${s.text}</p>`)}<p>Il se déclenche après la salle en cours, dès que le donjon possède ${s.cost} ombres. Il en a ${g.shadow}. Chaque braise que vous dépensez lui en donne une.</p>${g.next ? `<p>Ensuite : <b>${SCHEMES[g.next].name}</b>. ${SCHEMES[g.next].text}</p>` : ''}${g.depth < 4 ? `<p><b>Chaque Dessein accompli donne 3 % de vie au gardien de l’étage.</b>${g.wrath ? ` Il en est à +${g.wrath * 3} %.` : ''}</p>` : ''}${g.curses.length ? `<h3>Déjà à l’œuvre</h3>${g.curses.map((c) => `<p><b>${SCHEMES[c].name}.</b> ${SCHEMES[c].text}</p>`).join('')}` : ''}`); },
  menu: () => openBook(`<h2>Menu</h2>${M?.game ? `<h3>Dire aux autres</h3><div class="emotes">${EMOTES.map((e, i) => `<button data-emote="${i}">${esc(e)}</button>`).join('')}</div>` : ''}<h3>Le reste</h3><div class="row"><button data-do="rules">Les règles</button><button data-do="registry">Le Registre</button>${G()?.gloom ? '<button data-do="gloom">Les Ténèbres</button>' : ''}<button data-do="sound">Le son</button>${net.solitary || !M ? '' : '<button data-do="copy">Copier le lien</button>'}<button data-do="leave">Quitter la table</button></div><p>${M?.me === 0 ? 'Tu es l’hôte : la partie tourne dans cet onglet et s’enregistre à chaque action. Tu peux le fermer, puis choisir « Reprendre l’expédition » à l’accueil.' : 'Si tu perds la connexion, tu retrouveras ta place en revenant.'}</p>`),
  copy: async () => { const url = `${location.origin}${location.pathname}#${M.code}`; try { await navigator.clipboard.writeText(url); toast('Lien copié. Envoie-le à tes amis.'); } catch { openBook(`<h2>Le lien de la table</h2><p><code>${esc(url)}</code></p>`); } },
  start: () => net.send({ t: 'start' }),
  leave: () => {
    book.open && book.close();
    const host = M?.me === 0 && G() && G().phase !== 'end';
    if (host) { openBook('<h2>Quitter la table ?</h2><p>Tu peux aussi fermer simplement l’onglet : l’expédition pourra reprendre depuis l’accueil. L’abandonner l’efface.</p><div class="row"><button class="main" data-do="pause">Garder pour plus tard</button><button data-do="quit">Abandonner l’expédition</button></div>'); return; }
    DO.quit();
  },
  pause: () => { location.hash = ''; location.reload(); },
  quit: () => { book.open && book.close(); net.leave(); M = null; queue.length = scenes.length = 0; history.replaceState(null, '', location.pathname); home(); },
  again: () => net.send({ t: 'lobby' }),
  left: () => stage.turn(-Math.PI / 4), right: () => stage.turn(Math.PI / 4), recenter: () => stage.recenter(),
  next: () => { scenes.shift(); over.dataset.now = ''; scene(); },
  go: () => { act({ t: 'go', room: roomPick }); roomPick = null; }, peek: () => act({ t: 'peek', room: roomPick }), climb: () => act({ t: 'climb' }), descend: () => act({ t: 'descend' }),
  ready: () => { act({ t: 'ready', h: cur, keep: keep[cur] ?? null }); sel = null; }, unready: () => act({ t: 'ready', h: cur, v: false }),
  keep: () => { if (keep[cur] === sel.i) delete keep[cur]; else keep[cur] = sel.i; render(); },
  confirm: () => useCard({}), grab: () => act({ t: 'grab', h: cur }), gate: () => act({ t: 'gate', h: cur }), exit: () => { act({ t: 'exit', h: cur }); sel = null; },
  piles: () => { const u = unit(G().combat, `h${cur}`); openBook(`<h2>Pioche</h2><p>Triée : l’ordre reste secret.</p>${deckHtml(u.draw)}<h2>Défausse</h2>${u.disc.length ? deckHtml(u.disc) : '<p>Vide.</p>'}`); },
};
function pickCard(i) {
  const u = unit(G().combat, `h${cur}`);
  if (!u || u.ready || u.out || u.hand[i] === undefined) return;
  sound('tap');
  sel = sel?.i === i ? null : { i, mode: canPlay(sim(), u, u.hand[i]) ? 'step' : 'play' };
  render();
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('button, [data-hero], [data-foe]');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.do) return DO[d.do]?.();
  if (d.card !== undefined) return pickCard(+d.card);
  if (d.mode) { sel = { i: sel.i, mode: d.mode }; return render(); }
  if (d.auto !== undefined) return net.send({ t: 'auto', seat: +d.auto });
  if (d.effects !== undefined) { fxOpen = fxOpen === +d.effects ? null : +d.effects; sound('tap'); return render(); }
  if (d.foe) { sound('tap'); return choices()?.units?.includes(d.foe) ? strikeAt(d.foe) : inspect(d.foe === foeSeen && $('#info')?.classList.contains('on') ? null : (foeSeen = d.foe)); }
  if (d.hero !== undefined) { const i = +d.hero; if (G()?.combat) { if (ours(i) && i !== cur) { cur = i; sel = null; render(); } else inspect(`h${i}`); } else if (G()) showHero(i); return; }
  if (d.lift) return act({ t: 'lift', h: cur, to: d.lift });
  if (d.call) return act({ t: 'call', h: cur, to: d.call, ember: !!d.ember });
  if (d.relight) return act({ t: 'relight', h: cur, c: Number(d.relight) });
  if (d.pass) return act({ t: 'pass', h: cur, to: d.pass });
  if (d.look) return gaze(d.look);
  if (d.want) return net.send({ t: 'want', cls: M.seats[M.me].want === d.want ? null : d.want });
  if (d.lock) return net.send({ t: 'lock', cls: d.lock });
  if (d.free) return net.send({ t: 'free', cls: d.free });
  if (d.sign) return net.send({ t: 'sign', v: d.sign });
  if (d.deck) return openBook(`<h2>${esc(HEROES[d.deck].name)}</h2><p>Son deck de départ.</p>${deckHtml([...new Set(starter(d.deck))])}<h3>${PACKS[d.deck].name}</h3><p>${esc(PACKS[d.deck].text)} ${reg.packs.includes(d.deck) ? 'Ce paquetage est ouvert.' : 'Ce paquetage s’ouvre dans le Registre.'}</p>${deckHtml([...new Set(PACKS[d.deck].deck)])}<h3>À trouver en chemin</h3>${deckHtml(Object.values(CARDS).filter((c) => c.cls === d.deck && c.rar !== 'base').map((c) => c.id))}`);
  if (d.list) return showHero(+d.list);
  if (d.tab) { sound('tap'); return openLedger(d.tab); }
  if (d.tomb) { const t = reg.graves.find((x) => x.id === d.tomb); return t && openBook(spread(t.name, 'Les cartes que son Revenant peut jouer, et que d’autres peuvent reprendre.', t.deck, 'graves', KIT())); }
  if (d.packSee) return openBook(spread(PACKS[d.packSee].name, `Le second deck de départ de ${first(HEROES[d.packSee].name)}. ${PACKS[d.packSee].text}`, packCards(d.packSee), 'packs', KIT()));
  if (d.packBuy) { const r = unlock(reg, d.packBuy); if (!r) return; keepReg(r); sound('loot'); openLedger('packs'); toast(`« ${PACKS[d.packBuy].name} » est ouvert.`); if (M && !M.game) { net.send({ t: 'pack', cls: d.packBuy, v: true }); } return; }
  if (d.gloom) { sound('tap'); return net.send({ t: 'gloom', v: +d.gloom }); }
  if (d.kit) { sound('tap'); return net.send({ t: 'pack', cls: d.kit, v: !!d.v }); }
  if (d.gcard) { gravePick = { ...gravePick, i: +d.gcard }; sound('tap'); return render(); }
  if (d.graveTo) { const i = gravePick?.i; gravePick = null; return act({ t: 'grave', h: G().bearer, v: 'prendre', i, to: +d.graveTo }); }
  if (d.grave) { sound('tap'); if (d.grave === 'prendre') { gravePick = { i: null }; return render(); } gravePick = null; if (d.grave === 'back') return render(); return act({ t: 'grave', h: G().bearer, v: d.grave }); }
  if (d.room) { roomPick = +d.room; sound('tap'); render(); if (!ours(G().bearer)) act({ t: 'wish', h: own()[0], room: +d.room }); return; } // sans la lanterne, toucher une porte donne son avis
  if (d.bearer) return act({ t: 'bearer', h: +d.bearer });
  if (d.take) { if (d.take !== 'none') keepCard($(`.cards [data-take="${d.take}"]`), d.h); return act({ t: 'take', h: +d.h, i: d.take === 'none' ? null : +d.take }); }
  if (d.loot) return act({ t: 'loot', h: +d.h, v: d.loot });
  if (d.give) return act({ t: 'give', h: +d.give });
  if (d.undo) { sound('tap'); return act(G().phase === 'camp' ? { t: 'leave', h: +d.undo, v: false } : { t: 'undo', h: +d.undo }); }
  if (d.wish) { sound('tap'); return act({ t: 'wish', h: +d.h, v: d.wish }); }
  if (d.choose) return act({ t: 'choose', h: +d.h, v: d.choose });
  if (d.emote) { book.close(); return net.send({ t: 'emote', i: +d.emote }); }
  if (G()?.phase === 'camp') {
    const h = own().filter((i) => !G().step.ready[i]), me = h.includes(campPick?.h) ? campPick.h : h[0];
    if (d.rest) return act({ t: 'rest', h: me, to: +d.rest });
    if (d.deckcard) { act({ t: campPick.what, h: me, i: +d.deckcard }); campPick = null; return; }
    if (d.camp === 'back') { campPick = null; return render(); }
    if (d.camp === 'hone' || d.camp === 'forget') { campPick = { h: me, what: d.camp }; return render(); }
    if (d.camp) return act({ t: d.camp, h: me });
  }
});
function showHero(i) { const h = G().heroes[i]; openBook(`<h2>${esc(h.name)}</h2><p><b>${HEROES[h.cls].power}.</b> ${esc(HEROES[h.cls].powerText)}</p>${h.relics.map((r) => `<p>${icon(RELIC_ICON[r])} <b>${RELICS[r].name}.</b> ${relicText(r, h.cls)}</p>`).join('')}${h.deck ? `<h3>${h.deck.length} cartes</h3>${deckHtml(h.deck, h)}` : `<p>${h.size} cartes dans son deck.</p>`}`); }
document.addEventListener('input', (ev) => { if (ev.target.dataset.vol) { setVolume(ev.target.dataset.vol, +ev.target.value); if (ev.target.dataset.vol === 'fx') sound('card'); } });
// Caméra : glisser pour tourner, molette ou deux doigts pour zoomer. Un vrai glissement n'est jamais un clic.
const touches = new Map(); let dragged = false;
$('#stage').addEventListener('pointerdown', (ev) => { if (!touches.size) dragged = false; touches.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }); });
addEventListener('pointermove', (ev) => {
  const t = touches.get(ev.pointerId);
  if (!t || !G()?.combat) return;
  const was = [...touches.values()].map((q) => ({ ...q })), px = t.x, py = t.y;
  if (!dragged && touches.size === 1 && Math.hypot(ev.clientX - t.x0, ev.clientY - t.y0) < 9) return;
  if (!dragged) { dragged = true; $('#info')?.classList.remove('on'); }
  t.x = ev.clientX; t.y = ev.clientY;
  if (touches.size === 1) return stage.turn((px - t.x) * 0.006, (t.y - py) * 0.004, true);
  const [a, b] = was, [c, d] = [...touches.values()], mid = (u, v) => [(u.x + v.x) / 2, (u.y + v.y) / 2], ang = (u, v) => Math.atan2(v.y - u.y, v.x - u.x), da = ang(c, d) - ang(a, b);
  stage.zoom(Math.hypot(c.x - d.x, c.y - d.y) / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), ...mid(c, d)); stage.slide(...mid(a, b), ...mid(c, d)); stage.turn(Math.atan2(Math.sin(da), Math.cos(da)), 0, true);
});
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, (ev) => touches.delete(ev.pointerId));
$('#stage').addEventListener('wheel', (ev) => { if (G()?.combat) { ev.preventDefault(); stage.zoom(Math.exp(-Math.max(-120, Math.min(120, ev.deltaY)) * 0.0016), ev.clientX, ev.clientY); } }, { passive: false });
$('#stage').addEventListener('click', (ev) => { if (!dragged) clickBoard(ev.clientX, ev.clientY); });
$('#stage').addEventListener('pointermove', (ev) => {
  if (ev.pointerType !== 'mouse' || !G()?.combat || busy || touches.size) return;
  const p = stage.pick(ev.clientX, ev.clientY), C = G().combat, u = p && ((p.units[0] && unit(C, p.units[0])) || C.units.find((x) => x.c === p.cell && !x.out));
  if (u) inspect(u.id); else $('#info')?.classList.remove('on');
});
app.addEventListener('scroll', () => { if (document.body.className === 'lobby') horizon.slide(app.scrollTop); }, { passive: true });
app.addEventListener('dblclick', (ev) => { const c = ev.target.closest('[data-look]')?.dataset.look; if (c) $(`.hall [data-lock="${c}"]:not(:disabled)`, app)?.click(); });
addEventListener('keydown', (ev) => { // au salon, les flèches passent d'un héros à l'autre
  const k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!k || document.body.className !== 'lobby' || book.open || M?.duel || ev.target.matches('input')) return;
  const l = Object.keys(HEROES); ev.preventDefault(); gaze(l[(l.indexOf(look) + k + l.length) % l.length]); $(`[data-look="${look}"]`, app)?.focus({ preventScroll: true });
});
addEventListener('keydown', (ev) => {
  if (!G()?.combat || book.open || scenes.length || ev.target.matches('input')) return;
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); stage.turn(ev.key === 'ArrowLeft' ? -Math.PI / 4 : Math.PI / 4); } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); stage.turn(0, ev.key === 'ArrowUp' ? 0.15 : -0.15); } else if (ev.key === 'r') stage.recenter();
  else if (/^[1-9]$/.test(ev.key)) pickCard(+ev.key - 1);
  else if (ev.key === 'Escape') { if (sel) sel = null; else fxOpen = null; render(); } else if (sel && ev.key === 'm') $('[data-mode=step]:not([disabled])')?.click(); else if (sel && ev.key === 'e') $('[data-mode=boost]:not([disabled])')?.click();
});
/** La porte d'entrée. Un navigateur ne laisse aucun site jouer du son avant un premier geste : ce geste ouvre la porte, et la musique part avec elle. */
async function threshold() {
  const porch = $('#porch'), push = $('button', porch), ready = Promise.race([Promise.all(['porte', 'porte-feu', 'portail', 'maconnerie', 'lanterne'].map((n) => { const i = new Image(); i.src = `art/${n}.webp`; return i.decode().catch(() => {}); })), new Promise((ok) => setTimeout(ok, 2500))]).then(() => porch.classList.add('lit')), open = () => { if (porch.classList.contains('open')) return; porch.classList.add('open'); removeEventListener('keydown', key); app.inert = false; setTimeout(() => porch.remove(), fx.calm.matches ? 0 : 2450); sound('door'); $('[name=name]', app)?.focus({ preventScroll: true }); };
  const go = () => { enter(); open(); }, key = (ev) => { if (!['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes(ev.key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); go(); } };
  if (!levels.music || await enter()) return void ready.then(() => setTimeout(open, fx.calm.matches ? 0 : 900)); // musique coupée, ou son déjà autorisé : la porte s'ouvre seule
  for (let i = 0; i < 18; i++) { const e = document.createElement('em'), r = Math.random; e.style.cssText = `--x:${(r() - 0.5) * 46};--y:${46 + r() * 44};--t:${4 + r() * 5}s;--w:${-r() * 8}s;--d:${(r() - 0.5) * 90}`; $('.scene', porch).append(e); }
  app.inert = true; porch.classList.add('wait'); push.hidden = false; push.focus({ preventScroll: true }); porch.addEventListener('click', go); addEventListener('keydown', key);
}
for (const c of Object.keys(HEROES)) new Image().src = `art/h-${c}.webp`; // prêts avant le premier écran de jeu
window.vepre = { stage, fx, portal, render, demo: (e) => animate(e, G().combat), get state() { return M; }, get busy() { return busy || queue.length > 0; } }; // pour les essais automatiques
home();
threshold();
