import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpedition, perform } from '../docs/js/expedition.js';
import { act, begin, canPlay, destinations, foesTurn, haunting, targets, unit } from '../docs/js/combat.js';
import { botMove } from '../docs/js/bot.js';
import { viewFor } from '../docs/js/view.js';
import { CARDS } from '../docs/js/cards.js';
import { HEROES, PACKS, starter } from '../docs/js/content.js';
import { GRAVES, PACK_COST, blank, choose, clean, cleanGrave, fromCode, record, toCode, unlock } from '../docs/js/registry.js';
import { Room } from '../docs/js/room.js';

const grave = (o = {}) => ({ id: 'abc-0', cls: 'nyra', name: 'Nyra la Borgne', player: 'Zoé', deck: [...starter('nyra'), 'execution', 'nid'], depth: 1, where: 'Salle hantée', by: 'Chaînier', last: 'execution', ...o });
const duo = [{ seat: 0, cls: 'aldric', player: 'Ana' }, { seat: 1, cls: 'seraphine', player: 'Bo' }];
const at = (S) => S.floor.rooms.find((r) => r.type === 'precedent');
/** Place le groupe devant la tombe, porte ouverte. */
function facing(light = 10, tombs = [grave()], party = duo) {
  const S = createExpedition(party, 7, tombs), r = at(S), near = S.floor.rooms.find((x) => x.c === r.doors[0]);
  near.done = true; S.floor.at = near.c; S.light = light; S.bearer = 0;
  return perform(S, 0, { t: 'go', room: r.c });
}

test('Un Précédent occupe une salle de combat par étage, et le premier étage en garde une autre', () => {
  for (let seed = 1; seed < 80; seed++) {
    const S = createExpedition(duo, seed, [grave(), grave({ id: 'b-1', cls: 'brom' })]);
    assert.equal(S.floor.rooms.filter((r) => r.type === 'precedent').length, 1);
    assert.ok(S.floor.rooms.some((r) => r.type === 'combat'));
  }
  assert.equal(at(createExpedition(duo, 7)), undefined);
});
test('Lanterne claire : le corps est là, et le Porteur choisit', () => {
  const { state: S } = facing();
  assert.equal(S.phase, 'grave');
  assert.equal(S.step.cards.length, 3);
  assert.ok(S.step.cards.includes('execution') && S.step.cards.includes('nid'));
  const v = viewFor(S, 1);
  assert.equal(v.step.soul.player, 'Zoé');
  assert.equal(v.step.soul.deck, undefined);
  assert.throws(() => perform(S, 1, { t: 'grave', h: 1, v: 'veiller' }));
  assert.equal(perform(S, 1, { t: 'wish', h: 1, v: 'veiller' }).state.step.wishes[1], 'veiller');
});
test('Prendre une carte : elle garde le nom du mort, et le donjon gagne 2 ombres', () => {
  const { state: S } = facing(), was = S.shadow;
  const T = perform(S, 0, { t: 'grave', h: 0, v: 'prendre', i: 0, to: 1 }).state;
  assert.equal(T.heroes[1].deck.at(-1), S.step.cards[0]);
  assert.deepEqual(T.heroes[1].gifts, [{ ref: S.step.cards[0], from: 'Zoé' }]);
  assert.ok(T.tombs[0].robbed && !T.tombs[0].rested);
  assert.ok(T.shadow + T.stats.schemes * 2 >= was + 2);
  assert.equal(T.phase, 'map');
});
test('Veiller : une braise, et la prochaine chute n’a pas lieu', () => {
  let { state: S } = facing();
  const light = S.light; S = perform(S, 0, { t: 'grave', h: 0, v: 'veiller' }).state;
  assert.equal(S.light, light - 1); assert.ok(S.ward && S.tombs[0].rested);
  begin(S, [], { kind: 'fight', foes: [{ type: 'veilleur' }], plan: 0 });
  const C = S.combat, h = unit(C, 'h0'), f = C.units.find((u) => u.side === 'foe');
  h.hp = 1; h.plates = 0; h.guard = 0; f.c = [h.c - 7, h.c + 1, h.c - 1].find((c) => !C.walls.includes(c) && !C.units.some((u) => u.c === c)); C.last = 'h0';
  foesTurn(S, []);
  assert.ok(!h.down && h.hp >= 1); assert.equal(S.ward, null);
});
test('Lanterne faible : le Revenant attaque, annonce ses cartes, et sa défaite le libère', () => {
  let { state: S } = facing(3);
  assert.equal(S.phase, 'combat'); assert.equal(S.combat.kind, 'precedent');
  const R = S.combat.units.find((u) => u.type === 'revenant');
  assert.ok(CARDS[R.intent.ref.replace('+', '')]);
  R.seen = true;
  const seen = JSON.stringify(viewFor(S, 0).combat.units.find((u) => u.type === 'revenant'));
  assert.ok(seen.includes('Zoé') && !seen.includes('"draw"') && !seen.includes('"deck"'));
  S.combat.units = S.combat.units.filter((u) => u.side === 'hero' || u === R); R.hp = 1; R.c = unit(S.combat, 'h0').c - 7; R.guard = 0;
  unit(S.combat, 'h0').hand = ['frapper']; 
  const won = perform(S, 0, { t: 'card', h: 0, i: 0, to: R.id }).state;
  assert.equal(won.phase, 'reward'); assert.ok(won.tombs[0].rested && won.tombs[0].beaten);
  assert.ok(won.step.picks.flat().every((c) => grave().deck.includes(c)));
  const got = perform(won, 0, { t: 'take', h: 0, i: 0 }).state;
  assert.equal(got.heroes[0].gifts.length, 1);
  assert.equal(perform(got, 0, { t: 'undo', h: 0 }).state.heroes[0].gifts.length, 0);
});
test('Toute carte peut être reprise par tout héros, et jouée par un Revenant', () => {
  const S0 = createExpedition(duo, 1);
  for (const ref of Object.keys(CARDS)) { if (CARDS[ref].dead) continue; const I = haunting(ref, S0); assert.ok(Number.isFinite(I.dmg) && I.dmg > 0 && I.range > 0, ref); }
  for (const cls of Object.keys(HEROES)) {
    const S = createExpedition([{ seat: 0, cls }, { seat: 1, cls: cls === 'brom' ? 'nyra' : 'brom' }], 3);
    begin(S, [], { kind: 'fight', foes: [{ type: 'rampant' }, { type: 'veilleur' }], plan: 0 });
    for (const ref of Object.keys(CARDS)) for (const boost of [false, true]) {
      const T = structuredClone(S), C = T.combat, me = unit(C, 'h0'), foe = C.units.find((u) => u.side === 'foe');
      C.bright = true; me.pa = 9; me.hand = [ref]; foe.c = [me.c - 7, me.c + 1, me.c - 1].find((c) => !C.walls.includes(c) && !C.units.some((u) => u.c === c));
      if (canPlay(T, me, ref, boost)) continue;
      const list = targets(T, me, ref); if (list && !list.length) continue;
      const to = list?.[0], a = { t: 'card', i: 0, boost, to };
      if (list && CARDS[ref].to.then) [a.cell] = destinations(T, ref, unit(C, to));
      try { act(T, [], me, a); } catch (e) { if (!e.userFacing) throw new Error(`${cls} joue ${ref} : ${e.message}`); }
      for (const u of T.combat?.units ?? []) assert.ok(Number.isFinite(u.hp) && (u.res === undefined || Number.isFinite(u.res)), `${cls} ${ref}`);
    }
  }
});
test('Les morts sont consignés avec leur joueur, leur deck, et ce qui les a tués', () => {
  let S = createExpedition(duo, 9);
  const r = S.floor.rooms.find((x) => x.type === 'combat'), near = S.floor.rooms.find((x) => x.c === r.doors[0]);
  near.done = true; S.floor.at = near.c; S.bearer = 0; S = perform(S, 0, { t: 'go', room: r.c }).state;
  for (const u of S.combat.units) if (u.side === 'hero') { u.hp = 1; u.plates = 0; }
  for (let k = 0; S.phase === 'combat' && k < 60; k++) for (const seat of [0, 1]) if (S.phase === 'combat' && !unit(S.combat, `h${seat}`).ready) S = perform(S, seat, { t: 'ready', h: seat }).state;
  assert.equal(S.phase, 'end'); assert.equal(S.ended.graves.length, 2);
  const g = S.ended.graves[0]; assert.equal(g.player, 'Ana'); assert.ok(g.by); assert.ok(!g.deck.includes('blessure'));
  const { reg, fresh, gained } = record(blank(), viewFor(S, 0), 0, 5);
  assert.ok(fresh); assert.equal(reg.graves.length, 1); assert.equal(reg.graves[0].cls, 'aldric'); assert.equal(gained, S.ended.treasure); assert.equal(reg.runs[0].dead.length, 2);
  assert.equal(record(reg, viewFor(S, 0), 0).fresh, false);
});
test('Une expédition entière avec deux Précédents se joue jusqu’au bout', () => {
  for (const light of [1, 2, 3]) {
    let S = createExpedition(duo, 40 + light, [grave(), grave({ id: 'c-1', cls: 'vesper', deck: starter('vesper') })]);
    for (let n = 0; S.phase !== 'end'; n++) { assert.ok(n < 6000); const k = [0, 1].find((s) => botMove(S, s)); S = perform(S, k, botMove(S, k)).state; }
    assert.equal(S.ended.tombs.length, 2);
  }
});
const over = (o = {}, stats = {}) => ({ seed: o.seed ?? 11, heroes: [{ seat: 0, cls: 'aldric', name: 'Aldric' }, { seat: 1, cls: 'nyra', name: 'Nyra' }], stats: { falls: 1, rooms: 5, kills: 9, greed: 1, ...stats }, ended: { won: true, depth: 1, treasure: 12, light: 4, lost: [], graves: [], tombs: [], ...o } });
test('Exploits et vestiges : chacun compte une seule fois', () => {
  const a = record(blank(), over(), 0), b = record(a.reg, over({ seed: 12 }), 0);
  assert.deepEqual(a.feats, ['sortie']); assert.deepEqual(b.feats, []); assert.equal(b.reg.vestiges, a.gained + 12);
  assert.ok(record(blank(), over({ light: 0, depth: 3 }, { falls: 0, greed: 0 }), 0).feats.join() === 'sortie,debout,nuit,mains,couchant');
});
test('Un Précédent veillé quitte le Registre, un Revenant vainqueur y gagne une mort', () => {
  const reg = { ...blank(), graves: [cleanGrave(grave())] }, t = { id: 'abc-0', met: true };
  const r = record(reg, over({ tombs: [{ ...t, rested: true }] }), 0);
  assert.equal(r.reg.graves.length, 0); assert.ok(r.feats.includes('chaine') && r.feats.includes('veille'));
  assert.equal(record(reg, over({ won: false, tombs: [{ ...t, won: true }] }), 0).reg.graves[0].kills, 1);
});
test('Le code d’export se relit, et un code trafiqué est assaini ou refusé', () => {
  const { reg } = record({ ...blank(), graves: [cleanGrave(grave({ player: 'Zoé 🕯' }))] }, over(), 0);
  assert.deepEqual(fromCode(toCode(reg)), reg);
  assert.equal(fromCode('bonjour'), null); assert.equal(fromCode('VEPRE1.@@'), null);
  const evil = clean({ v: 1, vestiges: -4, feats: ['constructor', 'nuit'], packs: ['__proto__'], graves: [{ id: 'x', cls: 'nyra', name: '<img src=x>', deck: ['frapper', 'frapper', 'parer', 'parer', 'toString', 'blessure'] }, { id: 'y', cls: 'constructor' }], runs: [null, 3] });
  assert.deepEqual([evil.vestiges, evil.feats, evil.packs, evil.graves.length, evil.graves[0].deck.length, evil.runs], [0, ['nuit'], [], 1, 4, []]);
  assert.ok(!evil.graves[0].name.includes('<'));
});
test('Paquetages : valides, du même nombre de cartes, et payés une fois', () => {
  for (const cls of Object.keys(HEROES)) { assert.equal(starter(cls, true).length, starter(cls).length); for (const c of PACKS[cls].deck) assert.ok(!CARDS[c].cls || CARDS[c].cls === cls, c); }
  const reg = unlock({ ...blank(), vestiges: PACK_COST }, 'brom');
  assert.deepEqual([reg.vestiges, reg.packs], [0, ['brom']]); assert.equal(unlock(reg, 'nyra'), null); assert.equal(unlock({ ...reg, vestiges: 99 }, 'brom'), null);
  assert.deepEqual(createExpedition([{ seat: 0, cls: 'brom', pack: true }, { seat: 0, cls: 'nyra' }], 1).heroes[0].deck, starter('brom', true));
});
test('Le tirage préfère deux joueurs différents', () => {
  for (let k = 0; k < 40; k++) { const l = choose([[grave({ id: 'a' }), grave({ id: 'b' })], [grave({ id: 'c' })]]); assert.equal(l.length, 2); assert.ok(l.some((g) => g.id === 'c')); }
  assert.equal(choose([[], []]).length, 0);
});
test('La table reçoit les morts de chacun, les vérifie, et les place au départ', () => {
  const room = new Room({ graceMs: 1e6 }), got = [], conn = { send: (m) => got.push(m), kick() {} };
  room.handle(conn, { t: 'join', name: 'Ana' });
  room.handle(conn, { t: 'legacy', graves: [grave({ player: 'Menteur' }), { cls: 'zzz' }, ...Array(20).fill(grave())] });
  assert.ok(room.seats[0].graves.length <= GRAVES); assert.equal(room.seats[0].graves[0].player, 'Ana');
  room.handle(conn, { t: 'legacy', graves: 'non' }); assert.equal(room.seats[0].graves.length, 0);
  room.handle(conn, { t: 'legacy', graves: [grave()] });
  room.handle(conn, { t: 'lock', cls: 'brom' }); room.handle(conn, { t: 'pack', cls: 'brom', v: true }); room.handle(conn, { t: 'lock', cls: 'silas' });
  room.handle(conn, { t: 'start' });
  assert.equal(room.game.tombs.length, 1); assert.ok(room.game.heroes.find((h) => h.cls === 'brom').pack);
  assert.ok(new Room({ saved: JSON.parse(JSON.stringify(room)) }).seats[0].graves.length);
});

// --- Les Ténèbres ---
import { GLOOM, SCHEMES } from '../docs/js/content.js';
import { campHeal, foeMax, radius, schemeCost } from '../docs/js/combat.js';
const dark = (n, seed = 4) => createExpedition(duo, seed, [], n);
test('Chaque palier applique sa règle, et garde celles d’avant', () => {
  assert.equal(GLOOM.length, 10);
  assert.equal(dark(0).light, 10); assert.equal(dark(1).light, 8);
  assert.equal(schemeCost(dark(2), 'mue'), SCHEMES.mue.cost); assert.equal(schemeCost(dark(3), 'mue'), SCHEMES.mue.cost - 1);
  assert.equal(campHeal(dark(4)), 10); assert.equal(campHeal(dark(5)), 6);
  const blow = (n) => { const S = dark(n); begin(S, [], { kind: 'fight', foes: [{ type: 'rampant' }], plan: 0 }); S.combat.bright = true; return viewFor(S, 0).combat.units.find((u) => u.side === 'foe').intent.dmg; };
  assert.equal(blow(6), blow(5) + 1);
  const signs = (n) => viewFor(dark(n), 0).floor.rooms.filter((r) => !r.type).map((r) => r.sign);
  assert.ok(signs(6).every(Boolean)); assert.ok(signs(7).length && signs(7).every((s) => s === null));
  assert.ok(foeMax(dark(8), { type: 'concierge' }) > foeMax(dark(7), { type: 'concierge' })); assert.equal(foeMax(dark(8), { type: 'rampant' }), foeMax(dark(7), { type: 'rampant' }));
  assert.ok(dark(9).heroes.every((h) => h.wounds === 1 && h.deck.includes('blessure')));
  const r = (n, light) => { const S = dark(n); begin(S, [], { kind: 'fight', foes: [{ type: 'rampant' }], plan: 0 }); S.light = light; return radius(S); };
  assert.deepEqual([r(9, 8), r(10, 8), r(10, 1), r(10, 0)], [3, 2, 1, -1]);
});
test('Une partie d’avant les Ténèbres continue sans elles', () => { const S = dark(0); delete S.gloom; assert.equal(viewFor(S, 0).gloom, 0); assert.ok(botMove(S, 0)); });
test('Chaque palier se joue jusqu’au bout', () => {
  for (const n of [5, 10]) { let S = dark(n, 70 + n); for (let k = 0; S.phase !== 'end'; k++) { assert.ok(k < 6000); const s = [0, 1].find((x) => botMove(S, x)); S = perform(S, s, botMove(S, s)).state; } assert.equal(S.ended.gloom, n); }
});
test('Un palier s’ouvre en remontant d’assez bas, au palier le plus haut', () => {
  const go = (reg, o) => record(reg, over({ seed: Math.floor(Math.random() * 1e9), ...o }), 0);
  assert.equal(go(blank(), { depth: 1 }).opened, 0); assert.equal(go(blank(), { depth: 2, won: false }).opened, 0);
  const a = go(blank(), { depth: 2 }); assert.deepEqual([a.opened, a.reg.gloom], [1, 1]);
  assert.equal(go(a.reg, { depth: 2 }).opened, 0); assert.equal(go(a.reg, { depth: 2, gloom: 1 }).reg.gloom, 2);
  assert.equal(go({ ...blank(), gloom: 5 }, { depth: 2, gloom: 5 }).opened, 0); assert.equal(go({ ...blank(), gloom: 5 }, { depth: 3, gloom: 5 }).opened, 6);
  assert.equal(go({ ...blank(), gloom: 10 }, { depth: 3, gloom: 10 }).reg.gloom, 10);
  assert.equal(go({ ...blank(), gloom: 5, feats: ['sortie', 'mains', 'couchant', 'penombre'] }, { depth: 3, gloom: 5, treasure: 20 }).gained, 30);
});
test('Un Registre d’avant garde le bénéfice d’une remontée de l’étage 2', () => {
  const old = record(blank(), over({ depth: 2 }), 0).reg; delete old.gloom; assert.equal(clean(old).gloom, 1); assert.equal(clean({ ...blank(), gloom: undefined }).gloom, 0); assert.equal(clean({ ...blank(), gloom: 99 }).gloom, 10);
});
test('L’hôte choisit le palier, dans la limite de ce que la table a ouvert', () => {
  const room = new Room({ graceMs: 1e6 }), box = [[], []], conns = box.map((b) => ({ send: (m) => b.push(m), kick() {} })), last = (i) => box[i].at(-1);
  room.handle(conns[0], { t: 'join', name: 'Ana' }); room.handle(conns[1], { t: 'join', name: 'Bo' });
  room.handle(conns[0], { t: 'gloom', v: 1 }); assert.equal(last(0).t, 'error');
  room.handle(conns[1], { t: 'legacy', graves: [], gloom: 4 }); assert.equal(last(0).reach, 4);
  room.handle(conns[1], { t: 'gloom', v: 2 }); assert.equal(last(1).t, 'error');
  room.handle(conns[0], { t: 'gloom', v: 4 }); assert.equal(last(1).gloom, 4);
  room.handle(conns[0], { t: 'lock', cls: 'brom' }); room.handle(conns[1], { t: 'lock', cls: 'nyra' }); room.handle(conns[0], { t: 'start' });
  assert.equal(room.game.gloom, 4); assert.equal(room.game.light, 8);
  const other = new Room({ graceMs: 1e6 }); other.handle(conns[0] = { send() {}, kick() {} }, { t: 'join', name: 'A' }); other.handle(conns[0], { t: 'legacy', graves: [], gloom: 'x' }); assert.equal(other.reach, 0);
});
