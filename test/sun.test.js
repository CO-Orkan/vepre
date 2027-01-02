// L'Aube : le quatrième niveau, sous l'Allumeur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpedition, perform } from '../docs/js/expedition.js';
import { act, day, dist, emberOf, ironOf, lit, mourners, needOf, unit } from '../docs/js/combat.js';
import { botMove } from '../docs/js/bot.js';
import { viewFor } from '../docs/js/view.js';
import { HEROES, starter } from '../docs/js/content.js';
import { CARDS } from '../docs/js/cards.js';
import { blank, clean, cleanGrave, record } from '../docs/js/registry.js';
import { Room } from '../docs/js/room.js';

const duo = [{ seat: 0, cls: 'aldric', player: 'Ana' }, { seat: 1, cls: 'seraphine', player: 'Bo' }];
const grave = (o = {}) => ({ id: 'abc-0', cls: 'nyra', name: 'Nyra la Borgne', player: 'Zoé', deck: starter('nyra'), depth: 1, where: 'Salle hantée', by: null, last: null, ...o });
/** Devant le trou, l'Allumeur battu. */
function rim(kin = [], deep = true, party = duo) { const S = createExpedition(party, 5, [], 0, { deep, kin }); Object.assign(S, { depth: 3, phase: 'climb', step: { down: true, wishes: party.map(() => null) } }); S.floors = [S.floor, S.floor]; return S; }
/** Le combat du soleil, première manche. */
function sunbed(kin = [], party = duo) { let S = perform(rim(kin, true, party), 0, { t: 'descend' }).state; for (const h of S.heroes) if (S.phase === 'camp') S = perform(S, h.seat, { t: 'leave', h: h.seat }).state; assert.equal(S.phase, 'combat'); return S; }
const souls = (S) => S.combat.units.filter((u) => u.soul), boss = (S) => S.combat.units.find((u) => u.type === 'couvrefeu');
const beside = (S, u) => { const C = S.combat; return Array.from({ length: C.w * C.h }, (_, c) => c).find((c) => dist(C, c, u.c) === 1 && !C.walls.includes(c) && !C.units.some((x) => x.c === c)); };
/** Passe la manche, héros indestructibles. */
function rest(S) { for (const u of S.combat.units) if (u.side === 'hero') { u.hp = u.max = 900; } const r = S.combat.round; for (const k of [0, 1]) if (S.phase === 'combat' && S.combat.round === r && !unit(S.combat, `h${k}`).ready) S = perform(S, k, { t: 'ready', h: k }).state; return S; }

test('Le trou ne mène au soleil que si l’Allumeur a déjà été battu une fois', () => {
  assert.equal(rim([], true).deep, true); assert.ok(!createExpedition(duo, 5).deep);
  const S = perform(rim(), 0, { t: 'descend' }).state; assert.equal(S.depth, 4); assert.equal(S.phase, 'camp'); assert.equal(S.scheme, 'rappel');
});
test('Quatre morts attendent toujours, même quand la table n’en a aucun', () => {
  const S = sunbed(); assert.equal(souls(S).length, 4); assert.ok(souls(S).every((u) => u.soul.elder && u.side === 'soul' && !u.ally)); assert.equal(day(S.combat), 0); assert.equal(boss(S).guard, ironOf(S)); assert.equal(ironOf(S), 12);
});
test('Les morts veillés aident, les abandonnés attaquent, deux de chaque au plus', () => {
  const S = rim([...['a', 'b', 'c'].map((id) => grave({ id, rested: true })), ...['d', 'e', 'f'].map((id) => grave({ id }))]), l = mourners(S);
  assert.equal(l.length, 4); assert.equal(l.filter((g) => g.rested).length, 2); assert.equal(l.filter((g) => g.ally).length, 1); assert.ok(l.every((g) => !g.elder));
});
test('Parler deux fois rallie un mort, une seule fois par héros et par manche', () => {
  let S = sunbed(); const u = souls(S)[0], iron = boss(S).guard; unit(S.combat, 'h0').c = beside(S, u); unit(S.combat, 'h1').c = beside(S, u); assert.equal(needOf(S, u), 2);
  S = perform(S, 0, { t: 'call', h: 0, to: u.id }).state; assert.equal(day(S.combat), 0);
  assert.throws(() => perform(S, 0, { t: 'call', h: 0, to: u.id }), /Une seule fois/);
  const o = perform(S, 1, { t: 'call', h: 1, to: u.id }); S = o.state; assert.equal(day(S.combat), 1); assert.ok(o.events.some((e) => e.t === 'rally' && e.day === 1));
  assert.equal(boss(S).guard, iron - 3); assert.ok(lit(S, S.combat.sun)); assert.ok(unit(S.combat, u.id).intent);
});
test('Une braise rallie d’un coup, deux pour un mort hostile', () => {
  let S = sunbed([grave({ id: 'x' })]); const foe = souls(S).find((u) => u.side === 'foe') ?? souls(S)[0]; unit(S.combat, 'h0').c = beside(S, foe); S.light = 5; const cost = emberOf(foe);
  S = perform(S, 0, { t: 'call', h: 0, to: foe.id, ember: true }).state; assert.equal(S.light, 5 - cost); assert.equal(day(S.combat), 1);
  const calm = souls(S).find((u) => u.side === 'soul' && !u.ally); unit(S.combat, 'h1').c = beside(S, calm); S.light = 0; assert.throws(() => perform(S, 1, { t: 'call', h: 1, to: calm.id, ember: true }), /braises/);
});
test('Le Rappel reprend un mort silencieux, sauf si on l’a rallié avant la fin de la manche', () => {
  for (const saved of [false, true]) { let S = sunbed(); S.shadow = 9; S = rest(S); const id = S.combat.recall; assert.ok(id, 'un mort est rappelé'); assert.equal(viewFor(S, 0).combat.recall, id);
    if (saved) { S.light = 9; unit(S.combat, 'h0').c = beside(S, unit(S.combat, id)); S = perform(S, 0, { t: 'call', h: 0, to: id, ember: true }).state; }
    S = rest(S); assert.equal(unit(S.combat, id).side, saved ? 'soul' : 'foe'); }
});
test('À la moitié de sa vie, le fer couvre la lanterne et la cloche sonne à chaque manche', () => {
  let S = sunbed(); boss(S).hp = Math.floor(boss(S).max / 2); S = rest(S); assert.ok(S.combat.veiled); const a = S.combat.knell.ring; S = rest(S); assert.notEqual(S.combat.knell.ring, a);
});
test('Le Couvre-feu abattu, il fait jour : pas de Remontée, et aucune tombe', () => {
  let S = sunbed(); S.graves = [grave()]; boss(S).hp = 1; boss(S).guard = 0; const h = unit(S.combat, 'h0'); h.c = beside(S, boss(S)); h.hand = ['frapper']; h.pa = 3;
  S = perform(S, 0, { t: 'card', h: 0, i: 0, to: boss(S).id }).state; assert.equal(S.phase, 'end'); assert.ok(S.ended.won && S.ended.dawn); assert.deepEqual(S.ended.graves, []); assert.equal(S.ended.depth, 4);
});
test('Le combat du soleil se joue jusqu’au bout, à 2, 3 et 4', () => {
  const four = ['aldric', 'seraphine', 'brom', 'silas'].map((cls, seat) => ({ seat, cls }));
  for (const n of [2, 3, 4]) { let S = sunbed([grave({ id: 'a', rested: true }), grave({ id: 'b' })], four.slice(0, n)); for (let k = 0; S.phase !== 'end'; k++) { assert.ok(k < 3000); const s = [...Array(n).keys()].find((x) => botMove(S, x)); S = perform(S, s, botMove(S, s)).state; } }
});
test('Le jour ramène les morts du Registre, et l’exploit le dit', () => {
  const game = (dawn, tombs = []) => ({ seed: 3, heroes: [{ seat: 0, cls: 'aldric', name: 'Aldric' }, { seat: 1, cls: 'nyra', name: 'Nyra' }], stats: { falls: 1, rooms: 5, kills: 9, greed: 1 }, ended: { won: true, depth: dawn ? 4 : 2, treasure: 12, light: 4, lost: [], graves: [], tombs, dawn } });
  const reg = { ...blank(), graves: [cleanGrave(grave())], peace: [cleanGrave(grave({ id: 'p' }))] }, r = record(reg, game({ day: 4, kin: 2, names: [] }), 0);
  assert.deepEqual([r.reg.graves.length, r.reg.peace.length, r.reg.dawns, r.home.length], [0, 0, 1, 2]); assert.ok(r.feats.includes('aube') && r.feats.includes('plein') && !r.feats.includes('personne')); assert.ok(r.reg.runs[0].dawn);
  assert.ok(record(blank(), game({ day: 1, kin: 0, names: [] }), 0).feats.includes('personne'));
  const calm = record(reg, game(null, [{ id: 'abc-0', met: true, rested: true }]), 0).reg; assert.deepEqual([calm.graves.length, calm.peace.length], [0, 2]); assert.deepEqual(clean(JSON.parse(JSON.stringify(calm))), calm);
  const old = blank(); delete old.peace; delete old.dawns; assert.deepEqual([clean(old).peace, clean(old).dawns], [[], 0]);
});
test('La table descend si un seul joueur connaît le trou, avec les morts de chacun', () => {
  const start = (deep) => { const room = new Room({ graceMs: 1e6 }), conn = { send() {}, kick() {} }; room.handle(conn, { t: 'join', name: 'Ana' }); room.handle(conn, { t: 'legacy', graves: [grave()], peace: [grave({ id: 'p' })], deep }); for (const cls of ['brom', 'silas']) room.handle(conn, { t: 'lock', cls }); room.handle(conn, { t: 'start' }); return room.game; };
  const a = start(true); assert.ok(a.deep); assert.deepEqual(a.kin.map((g) => [g.id, !!g.rested]).sort(), [['abc-0', false], ['p', true]]); assert.ok(!start(false).deep); assert.ok(!start('oui').deep);
});
test('Chaque classe a sa légendaire et au moins une épique', () => {
  for (const cls of Object.keys(HEROES)) for (const rar of ['epique', 'legendaire']) assert.ok(Object.values(CARDS).some((c) => c.cls === cls && c.rar === rar), `${cls} ${rar}`);
});
