// Vraies parties dans de vrais navigateurs (Edge), à travers le vrai courtier PeerJS.
// Usage : npm start, puis node tools/e2e.mjs <solo|solomobile|duo|quatre|fin|nef|retour|forge|fond> [url]
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
const [, , part = 'solo', url = 'http://localhost:3000/'] = process.argv;
await mkdir('.shots', { recursive: true });
const b = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--mute-audio'] });
let failed = false;
const say = (...a) => console.log(`[${part}]`, ...a), check = (ok, what) => { say(ok ? 'ok  ' : 'KO  ', what); if (!ok) failed = true; };
const T0 = Date.now();
async function player(name, viewport = { width: 1366, height: 768 }, mobile = false) {
  const ctx = await b.newContext({ viewport, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, reducedMotion: 'reduce' }), p = await ctx.newPage();
  p.on('pageerror', (e) => { failed = true; say(name, 'ERREUR', e.message, e.stack?.split('\n')[1]); });
  p.on('console', (m) => { if (m.type() === 'error') { failed = true; say(name, m.text().slice(0, 300)); } });
  p.setDefaultTimeout(15000);
  await p.goto(url); await p.fill('[name=name]', name);
  return p;
}
const shot = (p, n) => p.screenshot({ path: `.shots/${n}.png` });
const state = (p) => p.evaluate(() => { const m = window.vepre.state; return { busy: window.vepre.busy, phase: m?.game?.phase, round: m?.game?.combat?.round, kind: m?.game?.combat?.kind, over: !!document.querySelector('#over .veil') }; });
const seen = new Set();
/** Un geste d'un joueur qui clique vraiment sur l'interface. Renvoie faux s'il n'a rien à faire. */
async function play(p, label) {
  const s = await state(p);
  if (s.busy) return false;
  const key = `${label}-${s.over ? 'recit' : s.kind ?? s.phase}`;
  if (!seen.has(key)) { seen.add(key); await p.waitForTimeout(450); await shot(p, key); }
  const click = async (q) => { const l = p.locator(q).first(); if (!(await l.count())) return false; await l.click({ timeout: 4000 }); return true; };
  if (s.over) return click('#over [data-do=next]');
  switch (s.phase) {
    case 'map': { if (!(await p.locator('.room.open[data-room]').count())) return false; const r = p.locator('.room.open[data-room]'); await r.nth(Math.floor(Math.random() * await r.count())).click(); return click('[data-do=go]'); }
    case 'reward': return click('.cards [data-take]');
    case 'loot': return (await click('[data-give]')) || (await click('[data-loot=need]:not([disabled])')) || click('[data-loot=greed]');
    case 'event': return click('[data-choose]:not([disabled])');
    case 'camp': return (await click('[data-rest]:not(:has(small))')) || click('[data-camp=leave]');
    case 'climb': return (part !== 'fin' && await click('[data-do=descend]')) || click('[data-do=climb]');
    case 'end': return false;
    case 'combat': return fight(p);
  }
  return false;
}
/** En combat, suit les conseils de l'automate, mais en passant par les clics. */
async function fight(p) {
  const a = await p.evaluate(async () => {
    const { botMove } = await import('./js/bot.js'), { state: M, stage } = window.vepre, g = M.game, C = structuredClone(g.combat);
    for (const u of C.units) if (u.side === 'hero') { u.hand ??= []; u.draw ??= []; u.disc ??= []; u.used ??= []; } else { u.type ??= 'rampant'; u.hp ??= 6; u.max ??= 6; u.intent ??= { act: 'strike', dmg: 5 }; u.fire ??= 0; u.guard ??= 0; u.weak ??= 0; }
    const S = { ...g, rng: 5, curses: {}, combat: C, heroes: g.heroes.map((h) => ({ ...h, deck: h.deck ?? [] })) };
    Object.assign(C, { back: [], over: null, nextId: 900 });
    const m = botMove(S, M.me, true);
    if (!m) return null;
    const pos = (c) => (typeof c === 'string' ? stage.project(c, stage.height(c) * 0.55) : stage.project(c, 0));
    return { m, to: m.to !== undefined ? pos(m.to) : null, cell: m.cell !== undefined ? pos(m.cell) : null };
  });
  if (!a) return false;
  const { m } = a, tap = async (q) => p.locator(q).first().click({ timeout: 4000 }), at = async (q) => { await p.mouse.click(q.x, q.y); };
  const cur = p.locator(`.party [data-hero="${m.h}"]:not(.cur)`);
  if (await cur.count()) await cur.click();
  const before = await p.evaluate(() => JSON.stringify(window.vepre.state.game.combat));
  if (m.t === 'ready') await tap('[data-do=ready]');
  else if (m.t === 'step' || m.t === 'card') {
    if (!(await p.locator(`[data-card="${m.i}"].sel`).count())) await p.locator(`[data-card="${m.i}"]`).click({ position: { x: 20, y: 50 } });
    if (m.t === 'step') { await tap('[data-mode=step]'); await at(a.cell); } else {
      if (m.boost) await tap('[data-mode=boost]');
      if (a.to) { await at(a.to); if (a.cell) await at(await p.evaluate((c) => window.vepre.stage.project(c, 0), m.cell)); } else await tap('[data-do=confirm]');
    }
  } else if (m.t === 'lift') await tap(`[data-lift="${m.to}"]`); else if (m.t === 'relight') await tap(`[data-relight="${m.c}"]`); else if (m.t === 'grab') await tap('[data-do=grab]'); else if (m.t === 'gate') await tap('[data-do=gate]'); else if (m.t === 'exit') await tap('[data-do=exit]');
  const ok = await p.waitForFunction((x) => { const g = window.vepre.state.game; return window.vepre.busy || !g?.combat || JSON.stringify(g.combat) !== x; }, before, { timeout: 2500 }).catch(() => null);
  if (!ok) { misses++; if (misses < 4) { say('geste sans effet', JSON.stringify(m)); await shot(p, `rate-${misses}`); } await p.keyboard.press('Escape'); if (misses % 3 === 0) await tap('[data-do=ready]').catch(() => {}); }
  return true;
}
let misses = 0;
async function until(ps, done, ms) { const t = Date.now(); while (Date.now() - t < ms) { if (await done()) return true; let any = false; for (const [p, l] of ps) any = (await play(p, l)) || any; if (!any) await ps[0][0].waitForTimeout(40); } return false; }
const solo = async (p, l, duo = ['ezekiel', 'morrigan']) => {
  await p.click('[value=solo]'); for (const h of duo) await p.click(`[data-lock=${h}]`); await p.waitForTimeout(500); await shot(p, `${l}-salon`);
  await p.click('[data-do=start]'); await p.waitForSelector('.map'); let fights = 0;
  const end = await until([[p, l]], async () => (await state(p)).phase === 'end', 75000);
  const s = await state(p); check(end || s.phase, `expédition jouée par clics jusqu'à : ${s.kind ?? s.phase}, ${misses} gestes sans effet`); check(misses < 6, 'les clics tombent juste');
  if (end) await shot(p, `${l}-fin`);
};
/** Rejoue une partie enregistrée avec l'automate, hors écran, jusqu'à ce que `stop` soit vrai. Essaie d'autres tirages si elle est perdue. */
async function forward(p, stop) {
  const at = await p.evaluate(() => Object.keys(localStorage).find((k) => JSON.parse(localStorage[k])?.room?.game)), saved = JSON.parse(await p.evaluate((k) => localStorage[k], at));
  const { perform } = await import('../docs/js/expedition.js'), { botMove } = await import('../docs/js/bot.js');
  for (let seed = 1; seed < 60; seed++) {
    let S = { ...structuredClone(saved.room.game), rng: seed * 7919 };
    for (let n = 0; n < 4000 && S.phase !== 'end'; n++) { const a = botMove(S, 0); if (!a) break; const next = perform(S, 0, a).state; if (stop(S, next)) { saved.room.game = S; saved.at = Date.now(); await p.evaluate(([k, v]) => { addEventListener('pagehide', () => { localStorage[k] = v; }); localStorage[k] = v; }, [at, JSON.stringify(saved)]); await p.reload(); await p.click('[value=resume]'); await p.waitForFunction(() => window.vepre.state?.game && !window.vepre.busy); return true; } S = next; }
  }
  return false;
}
const scenarios = {
  /** La fin heureuse : butin de la Concierge, Remontée, écran de victoire. */
  fin: async () => {
    const p = await player('Ana'); await p.click('[value=solo]'); for (const h of ['aldric', 'seraphine']) await p.click(`[data-lock=${h}]`); await p.click('[data-do=start]'); await p.waitForSelector('.map');
    check(await forward(p, (S, next) => S.phase === 'loot' && next.phase === 'climb' && S.heroes.every((h) => h.hp > h.max / 2)), 'Concierge battue, butin à prendre');
    await until([[p, 'fin']], async () => (await state(p)).phase === 'climb' && !(await state(p)).over, 20000); await p.waitForSelector('[data-do=climb]'); await shot(p, 'fin-remontee'); check(true, 'après le butin, la Remontée s’affiche');
    await until([[p, 'fin']], async () => (await state(p)).kind === 'ascent', 15000); check((await state(p)).kind === 'ascent', 'la Remontée commence');
    check(await forward(p, (S, next) => next.phase === 'end' && next.ended.won), 'Remontée presque finie');
    await until([[p, 'fin']], async () => (await state(p)).phase === 'end', 25000); const e = await p.evaluate(() => vepre.state.game.ended); check(e?.won && await p.locator('.tally').count(), 'l’écran de victoire s’affiche'); await shot(p, 'fin-victoire');
  },
  /** L'étage 2 : l'escalier, un combat, le Chœur, les deux Remontées, la victoire. */
  nef: async () => {
    const p = await player('Ana'); await p.click('[value=solo]'); for (const h of ['morrigan', 'seraphine']) await p.click(`[data-lock=${h}]`); await p.click('[data-do=start]'); await p.waitForSelector('.map');
    const well = (S) => S.heroes.every((h) => h.hp > h.max / 2), at = (S) => S.depth === 2;
    check(await forward(p, (S, next) => next.phase === 'climb' && next.step.down && well(S)), 'arrivée à l’escalier'); await until([[p, 'nef']], async () => (await state(p)).phase === 'climb' && !(await state(p)).over, 15000);
    check(await p.locator('[data-do=descend]').count() && await p.locator('[data-do=climb]').count(), 'les deux choix sont là'); await p.click('[data-do=descend]'); await p.waitForSelector('.map'); check((await p.locator('.where').textContent()).includes('La Nef inverse'), 'la carte de la Nef s’affiche'); await until([[p, 'nef']], async () => !(await state(p)).over, 5000);
    await until([[p, 'nef']], async () => (await state(p)).round >= 2, 20000); check((await state(p)).round >= 2 || (await state(p)).phase !== 'map', 'un combat de la Nef se joue par clics');
    check(await forward(p, (S, next) => at(S) && !S.combat && next.combat?.kind === 'boss' && well(S)), 'porte du Chœur'); await until([[p, 'nef']], async () => (await state(p)).kind === 'boss', 15000); await until([[p, 'nef']], async () => !(await state(p)).over, 5000);
    check(await p.locator('.score li').count() >= 3, 'la partition s’affiche'); await until([[p, 'nef']], async () => (await state(p)).round >= 3 || (await state(p)).phase !== 'combat', 25000); await shot(p, 'nef-choeur'); check((await state(p)).round >= 3 || (await state(p)).phase !== 'combat', 'deux manches contre le Chœur'); check(misses < 4, `${misses} gestes sans effet`);
  },
  /** Suite : après le Chœur, deux étages à remonter. */
  retour: async () => {
    const p = await player('Ana'); await p.click('[value=solo]'); for (const h of ['morrigan', 'seraphine']) await p.click(`[data-lock=${h}]`); await p.click('[data-do=start]'); await p.waitForSelector('.map');
    check(await forward(p, (S, next) => S.depth === 2 && (S.deepest ?? 1) < 2 && S.combat?.kind === 'ascent' && next.phase === 'climb'), 'première Remontée presque finie'); await until([[p, 'retour']], async () => (await state(p)).phase === 'climb', 15000); check((await p.locator('.panel').textContent()).includes('Encore un étage'), 'il reste un étage à remonter'); await shot(p, 'retour-loge');
    check(await forward(p, (S, next) => next.phase === 'end' && next.ended.won && next.ended.depth === 2), 'seconde Remontée presque finie'); await until([[p, 'retour']], async () => (await state(p)).phase === 'end', 25000); check((await p.evaluate(() => vepre.state.game.ended))?.depth === 2, 'victoire depuis l’étage 2'); await shot(p, 'retour-victoire');
  },
  /** L'étage 3 : l'escalier de la Nef, un combat de la Forge, l'Allumeur, puis trois étages à remonter. */
  forge: async () => {
    const p = await player('Ana'); await p.click('[value=solo]'); for (const h of ['morrigan', 'silas']) await p.click(`[data-lock=${h}]`); await p.click('[data-do=start]'); await p.waitForSelector('.map');
    check(await forward(p, (S, next) => S.depth === 2 && next.phase === 'climb' && next.step.down), 'escalier de la Nef'); await until([[p, 'forge']], async () => (await state(p)).phase === 'climb' && !(await state(p)).over, 15000);
    await p.click('[data-do=descend]'); await p.waitForSelector('.map'); check((await p.locator('.where').textContent()).includes('La Forge du couchant'), 'la carte de la Forge s’affiche'); await until([[p, 'forge']], async () => !(await state(p)).over, 5000);
    await until([[p, 'forge']], async () => (await state(p)).round >= 2, 20000); check((await state(p)).round >= 2 || (await state(p)).phase !== 'map', 'un combat de la Forge se joue par clics'); await shot(p, 'forge-combat');
    check(await forward(p, (S, next) => S.depth === 3 && S.combat?.kind === 'boss'), 'porte de l’Allumeur'); await until([[p, 'forge']], async () => (await state(p)).kind === 'boss', 15000); await until([[p, 'forge']], async () => !(await state(p)).over, 5000);
    { const w = await p.locator('.where').textContent(), st = await state(p); if (!w.includes('Réverbères')) say('écran :', w, JSON.stringify(st)); check(w.includes('Réverbères'), 'le compte des réverbères s’affiche'); } await until([[p, 'forge']], async () => (await state(p)).round >= 3 || (await state(p)).phase !== 'combat', 30000); await shot(p, 'forge-allumeur'); check((await state(p)).round >= 3 || (await state(p)).phase !== 'combat', 'deux manches contre l’Allumeur'); check(misses < 4, `${misses} gestes sans effet`);
  },
  /** La fin de la grande descente : l'Allumeur tombe, puis la dernière Remontée. */
  fond: async () => {
    const p = await player('Ana'); await p.click('[value=solo]'); for (const h of ['morrigan', 'silas']) await p.click(`[data-lock=${h}]`); await p.click('[data-do=start]'); await p.waitForSelector('.map');
    check(await forward(p, (S, next) => S.depth === 3 && S.phase === 'loot' && next.phase === 'climb'), 'l’Allumeur est battu'); await until([[p, 'fin']], async () => (await state(p)).phase === 'climb' && !(await state(p)).over, 15000); check((await p.locator('.panel').textContent()).includes('La dernière braise'), 'le fond de l’expédition s’affiche'); await shot(p, 'fond-seuil');
    check(await forward(p, (S, next) => next.phase === 'end' && next.ended.won && next.ended.depth === 3), 'dernière Remontée presque finie'); await until([[p, 'fin']], async () => (await state(p)).phase === 'end', 25000); check((await p.evaluate(() => vepre.state.game.ended))?.depth === 3, 'victoire depuis l’étage 3'); const tune = await p.evaluate(async () => (await import(performance.getEntriesByType('resource').map((r) => r.name).find((n) => /js\/audio\.js/.test(n)))).playing()?.name); check(tune === 'victoire', `musique de fin : ${tune}`); await shot(p, 'fond-victoire');
  },
  solo: async () => { const p = await player('Ana'); await shot(p, 'solo-accueil'); await solo(p, 'solo'); },
  solomobile: async () => { const p = await player('Ana', { width: 390, height: 844 }, true); await shot(p, 'tel-accueil'); await solo(p, 'tel', ['vesper', 'silas']); },
  async quatre() {
    const size = { width: 1000, height: 700 }, a = await player('Ana', size); await a.click('[value=create]'); const code = (await a.locator('.code b').textContent({ timeout: 25000 })).trim();
    const rest = await Promise.all([['Bastien', size], ['Cleo', { width: 390, height: 844 }, true], ['Dan', size]].map(async (o) => { const p = await player(...o); await p.fill('[name=code]', code); await p.click('[value=join]'); await p.waitForSelector('.crew'); return p; }));
    const all = [a, ...rest]; await a.waitForSelector('.crew li:nth-child(4)', { timeout: 30000 });
    for (const [i, h] of ['aldric', 'seraphine', 'nyra', 'brom'].entries()) { await all[i].click(`[data-lock=${h}]`); await all[i].waitForSelector('.hero.mine'); } await shot(a, 'quatre-salon');
    await a.click('[data-do=start]:not([disabled])'); const ps = all.map((p, i) => [p, `quatre-${i}`]);
    const ok = await until(ps, async () => { const s = await state(a); return s.kind && s.round >= 3; }, 60000); check(ok, 'quatre joueurs atteignent la 3e manche d’un combat'); check(misses < 4, `${misses} gestes sans effet`);
    await a.waitForTimeout(500); const views = await Promise.all(all.map((p) => p.evaluate(() => JSON.stringify(window.vepre.state.game.combat?.units.map((u) => [u.id, u.c, u.hp]))))); check(new Set(views).size === 1, 'même plateau chez les quatre'); await shot(a, 'quatre-fin'); await shot(rest[1], 'quatre-tel');
  },
  async duo() {
    const a = await player('Ana'); await a.click('[value=create]'); const code = (await a.locator('.code b').textContent({ timeout: 25000 })).trim();
    const c = await player('Bastien', { width: 390, height: 844 }, true); await c.fill('[name=code]', code.toLowerCase()); await c.click('[value=join]'); await a.waitForSelector('.crew li:nth-child(2)', { timeout: 30000 });
    await c.click('[data-lock=nyra]'); await a.waitForSelector('[data-lock=nyra]:has-text("Défier Bastien")'); await shot(a, 'duo-defi'); await a.click('[data-lock=nyra]'); await c.waitForSelector('.signs'); await a.waitForSelector('.signs'); await shot(a, 'duo-duel');
    await a.click('[data-sign=pierre]'); await c.click('[data-sign=ciseaux]'); await a.waitForSelector('.duel .win'); await shot(c, 'duo-duel-fin'); await a.waitForSelector('.duel', { state: 'detached' });
    check((await a.locator('.hero.mine h3').textContent()) === 'Nyra', 'le duel donne Nyra à Ana'); await c.click('[data-lock=seraphine]'); await a.click('[data-do=start]:not([disabled])'); await c.waitForSelector('.map'); check(true, 'les deux joueurs sont partis');
    await until([[a, 'duo'], [c, 'duo-tel']], async () => (await state(a)).phase === 'combat' && (await state(a)).round >= 2, 30000);
    for (const [p, who] of [[c, 'invité'], [a, 'hôte']]) {
      for (const q of [a, c]) await q.waitForFunction(() => !window.vepre.busy); await a.waitForTimeout(300); for (const q of [a, c]) await q.waitForFunction(() => !window.vepre.busy); const hand = () => p.evaluate(() => JSON.stringify([window.vepre.state?.game?.combat?.round, window.vepre.state?.game?.heroes.map((h) => h.hp), window.vepre.state?.game?.combat?.units.find((u) => u.hand)?.hand])); const was = await hand();
      await p.reload(); if (who === 'hôte') { /* l'hôte retrouve sa table par son lien */ } await p.fill('[name=name]', who === 'hôte' ? 'Ana' : 'Bastien'); await p.click('[value=join]'); await p.waitForFunction(() => window.vepre.state?.game && !window.vepre.busy, null, { timeout: 45000 }); const now = await hand(), host = await a.evaluate(() => JSON.stringify(window.vepre.state?.game?.heroes.map((h) => h.hp))); check(now === was, `${who} rechargé : même partie, même main`); if (now !== was) say('avant', was, 'après', now, 'chez l’hôte', host);
      await a.waitForFunction(() => window.vepre.state?.seats.every((s) => s.online), null, { timeout: 45000 });
    }
    const r0 = (await state(a)); await until([[a, 'duo'], [c, 'duo-tel']], async () => { const s = await state(a); return s.phase !== 'combat' || s.round > r0.round; }, 25000); const s = await state(a); check(s.phase !== 'combat' || s.round > r0.round, 'la partie continue après les deux rechargements');
  },
};
try { await scenarios[part](); } catch (e) { failed = true; say('ÉCHEC', e.message.slice(0, 600)); for (const [i, c] of b.contexts().entries()) await shot(c.pages()[0], `echec-${part}-${i}`).catch(() => {}); }
say(`${((Date.now() - T0) / 1000).toFixed(0)} s`);
await b.close(); process.exit(failed ? 1 : 0);
