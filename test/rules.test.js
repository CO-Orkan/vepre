import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpedition, perform } from '../docs/js/expedition.js';
import { begin, foesOf, lit, plan, radius, targets, unit, act, paths } from '../docs/js/combat.js';
import { CARDS, card, fill } from '../docs/js/cards.js';
import { HEROES, PLANS, BOSS_PLAN, starter, RELICS } from '../docs/js/content.js';
import { makeFloor, reached } from '../docs/js/floor.js';
import { botMove } from '../docs/js/bot.js';
import { viewFor } from '../docs/js/view.js';

const team = (...c) => c.map((cls, seat) => ({ seat, cls }));
/** Combat sur mesure : ennemis et héros posés où l'on veut. */
function arena(cls, foes, { kind = 'fight', at = {} } = {}) {
  const S = createExpedition(team(...cls), 7);
  begin(S, [], { kind, foes: foes.map((type) => ({ type })), plan: 3 });
  S.phase = 'combat'; S.combat.walls = [];
  for (const [id, c] of Object.entries(at)) unit(S.combat, id).c = c;
  return S;
}
const give = (S, h, ...refs) => { unit(S.combat, `h${h}`).hand = refs; };

test('contenu : decks, textes et plans cohérents', () => {
  for (const cls in HEROES) { assert.equal(starter(cls).length, 10); for (const c of starter(cls)) assert.ok(CARDS[c], c); assert.equal(Object.values(CARDS).filter((c) => c.cls === cls).length, 10); }
  for (const c of Object.values(CARDS)) for (const ref of [c.id, `${c.id}+`]) for (const s of [c.text, c.boost, c.relay, c.night]) assert.doesNotMatch(fill(ref, s) ?? '', /undefined|\{/, ref);
  for (const p of [...PLANS, BOSS_PLAN]) { assert.ok(p.every((r) => r.length === 7)); assert.equal([...p.join('')].filter((k) => k === 'h').length, 4); }
});

test('étages : reliés, un de chaque salle utile, bivouac obligatoire avant le gardien', () => {
  for (let seed = 0; seed < 400; seed++) {
    const f = makeFloor({ rng: seed }), by = (t) => f.rooms.filter((r) => r.type === t);
    assert.equal(f.rooms.length, 10);
    for (const t of ['entree', 'brasero', 'elite', 'coffre', 'bivouac', 'gardien']) assert.equal(by(t).length, 1, t);
    assert.deepEqual(by('gardien')[0].doors, [by('bivouac')[0].c]);
    for (const r of f.rooms) r.done = true;
    assert.equal(reached(f).size, 10);
  }
});

test('une braise dépensée passe au donjon', () => {
  let S = createExpedition(team('tancrede', 'maelle'), 3);
  const sum = S.light + S.shadow, seat = S.heroes[S.bearer].seat;
  S = perform(S, seat, { t: 'peek', room: viewFor(S, seat).floor.rooms.find((r) => r.open).c }).state;
  assert.equal(S.light, 9); assert.equal(S.light + S.shadow, sum);
  assert.throws(() => perform(S, 1 - seat, { t: 'go', room: 0 }), /Porteur/);
});

test('une action refusée ne change rien', () => {
  const S = arena(['tancrede', 'maelle'], ['rampant']), before = JSON.stringify(S);
  assert.throws(() => perform(S, 0, { t: 'card', h: 1, i: 0 }), /pas le tien/);
  assert.throws(() => perform(S, 0, { t: 'card', h: 0, i: 99 }));
  assert.throws(() => perform(S, 0, { t: 'step', h: 0, i: 0, cell: 0 }));
  assert.equal(JSON.stringify(S), before);
});

test('lumière : le rayon suit les braises, embraser exige d’être éclairé', () => {
  const S = arena(['tancrede', 'maelle'], ['rampant'], { at: { h0: 52, h1: 45, f1: 38 } });
  S.combat.lantern = { on: 'h0' };
  for (const [n, r] of [[10, 3], [7, 3], [6, 2], [3, 2], [2, 1], [0, -1]]) { S.light = n; assert.equal(radius(S), r); }
  give(S, 1, 'frapper');
  assert.throws(() => perform(S, 1, { t: 'card', h: 1, i: 0, to: 'f1', boost: true }), /lumière/);
  S.light = 5;
  const T = perform(S, 1, { t: 'card', h: 1, i: 0, to: 'f1', boost: true }).state;
  assert.equal(T.light, 4 + 0); assert.equal(T.shadow, S.shadow + 1); assert.equal(foesOf(T.combat ?? { units: [] }).length, 0);
});

test('Isaure : Nuit, aucun embrasement, invisible aux tirs', () => {
  const S = arena(['isaure', 'tancrede'], ['veilleur', 'arbaletrier'], { at: { h0: 0, h1: 48, f1: 1, f2: 4 } });
  S.combat.lantern = { on: 'h1' };
  give(S, 0, 'sourde', 'sourde');
  assert.throws(() => perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1', boost: true }));
  const T = perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(unit(T.combat, 'f1').hp, 3);
  assert.notEqual(plan(S, unit(S.combat, 'f2')).hit, 'h0');
});

test('Relais : actif seulement après un autre héros', () => {
  const S = arena(['maelle', 'tancrede'], ['concierge'], { at: { h0: 30, h1: 37, f1: 31 } });
  give(S, 0, 'battant', 'battant'); give(S, 1, 'parer');
  const hp = unit(S.combat, 'f1').hp;
  let T = perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(unit(T.combat, 'f1').hp, hp - 3);
  T = perform(T, 1, { t: 'card', h: 1, i: 0 }).state;
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(unit(T.combat, 'f1').hp, hp - 9);
  assert.equal(T.combat.glas, 1);
});

test('Plaque et Rempart protègent', () => {
  const S = arena(['tancrede', 'maelle'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
  S.combat.last = 'h1'; S.combat.wall = 'h0'; S.combat.lantern = { on: 'h0' };
  assert.equal(plan(S, unit(S.combat, 'f1')).hit, 'h0');
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.equal(unit(T.combat, 'h0').hp, 26 - (7 - 3)); assert.equal(unit(T.combat, 'h0').plates, 2);
});

test('chute : Blessure, une carte à terre, puis relevé contre une braise', () => {
  const S = arena(['tancrede', 'maelle'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
  Object.assign(unit(S.combat, 'h1'), { hp: 1 }); S.combat.last = 'h1'; S.combat.lantern = { on: 'h1' };
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  const m = unit(T.combat, 'h1');
  assert.ok(m.down); assert.equal(T.heroes[1].wounds, 1); assert.deepEqual(T.combat.lantern, { at: 31 });
  give(T, 1, 'parer', 'parer');
  T = perform(T, 1, { t: 'card', h: 1, i: 0 }).state;
  assert.throws(() => perform(T, 1, { t: 'card', h: 1, i: 0 }), /terre/);
  assert.throws(() => perform(T, 1, { t: 'step', h: 1, i: 0, cell: 32 }), /terre/);
  T = perform(T, 0, { t: 'lift', h: 0, to: 'h1' }).state;
  assert.equal(unit(T.combat, 'h1').hp, 8); assert.equal(T.light, S.light - 1);
});

test('quatrième chute : mort, et un rescapé prend la relève', () => {
  const S = arena(['tancrede', 'maelle'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
  S.heroes[1].wounds = 3; S.heroes[1].deck.push('tocsin'); Object.assign(unit(S.combat, 'h1'), { hp: 1 }); S.combat.last = 'h1';
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.ok(T.heroes[1].dead);
  T.floor.at = T.floor.rooms.find((r) => r.type === 'combat').c;
  unit(T.combat, 'f1').hp = 1; unit(T.combat, 'h0').c = 31; give(T, 0, 'frapper');
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(T.heroes[1].dead, false); assert.notEqual(T.heroes[1].cls, 'maelle'); assert.equal(T.stats.deaths.length, 1);
});

test('butin : Besoin passe avant Cupidité, la Rancune compense', () => {
  const S = createExpedition(team('tancrede', 'maelle', 'isaure'), 5);
  S.phase = 'loot'; S.step = { relic: 'dent', votes: [null, null, null] };
  assert.throws(() => perform(S, 1, { t: 'loot', h: 1, v: 'need' }), /affinité/);
  let T = perform(S, 1, { t: 'loot', h: 1, v: 'greed' }).state;
  assert.equal(viewFor(T, 0).step.votes[1], 'secret');
  T = perform(T, 0, { t: 'loot', h: 0, v: 'need' }).state;
  const { state, events } = perform(T, 2, { t: 'loot', h: 2, v: 'need' }), e = events.find((x) => x.t === 'loot');
  assert.ok([0, 2].includes(e.winner)); assert.ok(e.rolls.length >= 1);
  assert.equal(state.heroes[2 - e.winner].grudge, 1); assert.equal(state.heroes[e.winner].grudge, 0);
});

test('secret : mains, pioche, salles et intentions cachées ne fuitent pas', () => {
  const S = arena(['isaure', 'tancrede'], ['veilleur', 'rampant'], { at: { h0: 0, h1: 48, f1: 3, f2: 47 } });
  S.combat.lantern = { on: 'h1' }; for (const f of foesOf(S.combat)) f.seen = false;
  const v = viewFor(S, 1), txt = JSON.stringify(v);
  assert.equal(v.combat.units[0].hand, null); assert.equal(v.combat.units[0].held, 5); assert.ok(v.combat.units[1].hand);
  assert.deepEqual(v.combat.units.find((u) => u.id === 'f1'), { id: 'f1', side: 'foe', c: 3, hidden: true, dark: true });
  assert.ok(v.combat.units.find((u) => u.id === 'f2').intent);
  assert.doesNotMatch(txt, /"rng"|"pool"/); assert.equal(v.seed, null); assert.equal(v.heroes[0].deck, null); assert.equal(v.next, null);
  assert.ok(v.floor.rooms.some((r) => r.type === null));
});

test('fuite : les ennemis restent dans la salle', () => {
  let S = createExpedition(team('tancrede', 'maelle'), 11);
  const r = S.floor.rooms.find((k) => k.type === 'combat'), seat = S.heroes[S.bearer].seat;
  for (const k of S.floor.rooms) if (k !== r) k.done = true;
  S = perform(S, seat, { t: 'go', room: r.c }).state;
  const n = foesOf(S.combat).length, from = S.floor.from;
  for (const h of [0, 1]) { unit(S.combat, `h${h}`).c = S.combat.exit[0]; S = perform(S, h, { t: 'exit', h }).state; }
  assert.equal(S.phase, 'map'); assert.equal(S.floor.at, from);
  const room = S.floor.rooms.find((k) => k.c === r.c);
  assert.equal(room.foes.length, n); assert.equal(room.done, false);
});

test('parties entières : 40 expéditions, mêmes graines, mêmes fins, état toujours sain', () => {
  const run = (seed, cls) => {
    let S = createExpedition(team(...cls), seed), n = 0;
    while (S.phase !== 'end') {
      let a, seat = -1;
      while (!a && ++seat < cls.length) a = botMove(S, seat, true);
      assert.ok(a, `bloqué en ${S.phase}, graine ${seed}`);
      S = perform(S, seat, a).state;
      assert.ok(S.light >= 0 && S.light <= 10 && S.shadow >= 0); assert.ok(++n < 3000);
      if (S.combat) {
        const on = S.combat.units.filter((u) => !u.out).map((u) => u.c);
        assert.equal(new Set(on).size, on.length, 'deux unités sur une case');
        for (const u of S.combat.units) { assert.ok(u.hp >= 0 && u.hp <= u.max); if (u.side === 'hero') assert.equal(u.hand.length + u.draw.length + u.disc.length + u.used.length, S.heroes[u.h].deck.length, 'cartes perdues'); }
      }
      viewFor(S, 0);
    }
    return JSON.stringify(S);
  };
  const sets = [['tancrede', 'maelle'], ['isaure', 'anselme'], ['maelle', 'isaure', 'anselme'], Object.keys(HEROES)];
  for (let i = 0; i < 40; i++) { const r = run(i, sets[i % 4]); if (i < 4) assert.equal(r, run(i, sets[i % 4])); }
});
