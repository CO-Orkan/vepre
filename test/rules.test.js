import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpedition, perform } from '../docs/js/expedition.js';
import { begin, foesOf, lit, plan, radius, targets, unit, act, paths } from '../docs/js/combat.js';
import { CARDS, card, fill } from '../docs/js/cards.js';
import { CHOIR_PLAN, FLOORS, FOES, FORGES, LAMP_PLAN, HEROES, NAVES, PLANS, BOSS_PLAN, starter, RELICS } from '../docs/js/content.js';
import { makeFloor, reached } from '../docs/js/floor.js';
import { botMove } from '../docs/js/bot.js';
import { viewFor } from '../docs/js/view.js';
import { effectsOn } from '../docs/js/effects.js';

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
  for (const cls in HEROES) { assert.equal(starter(cls).length, 10); for (const c of starter(cls)) assert.ok(CARDS[c], c); for (const r of ['epique', 'legendaire']) assert.ok(Object.values(CARDS).some((c) => c.cls === cls && c.rar === r), `${cls} : une carte ${r}`); }
  for (const c of Object.values(CARDS)) for (const ref of [c.id, `${c.id}+`]) for (const s of [c.text, c.boost, c.relay, c.sly, c.dose]) assert.doesNotMatch(fill(ref, s) ?? '', /undefined|\{/, ref);
  for (const p of [...PLANS, BOSS_PLAN]) { assert.ok(p.every((r) => r.length === 7)); assert.equal([...p.join('')].filter((k) => k === 'h').length, 4); }
});

test('Séraphine part avec au moins trois cartes qui posent un cierge', () => {
  assert.ok(starter('seraphine').filter((c) => ['lumiere', 'sanctuaire', 'benediction', 'procession'].includes(c) && /cierge/i.test(CARDS[c].text)).length >= 3);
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
  let S = createExpedition(team('aldric', 'seraphine'), 3);
  const sum = S.light + S.shadow, seat = S.heroes[S.bearer].seat;
  S = perform(S, seat, { t: 'peek', room: viewFor(S, seat).floor.rooms.find((r) => r.open).c }).state;
  assert.equal(S.light, 9); assert.equal(S.light + S.shadow, sum);
  assert.throws(() => perform(S, 1 - seat, { t: 'go', room: 0 }), /Porteur/);
});

test('une action refusée ne change rien', () => {
  const S = arena(['aldric', 'seraphine'], ['rampant']), before = JSON.stringify(S);
  assert.throws(() => perform(S, 0, { t: 'card', h: 1, i: 0 }), /pas le tien/);
  assert.throws(() => perform(S, 0, { t: 'card', h: 0, i: 99 }));
  assert.throws(() => perform(S, 0, { t: 'step', h: 0, i: 0, cell: 0 }));
  assert.equal(JSON.stringify(S), before);
});

test('lumière : le rayon suit les braises, embraser exige d’être éclairé', () => {
  const S = arena(['aldric', 'seraphine'], ['rampant'], { at: { h0: 52, h1: 45, f1: 38 } });
  S.combat.lantern = { on: 'h0' }; unit(S.combat, 'f1').hp = 6;
  for (const [n, r] of [[10, 3], [7, 3], [6, 2], [3, 2], [2, 1], [0, -1]]) { S.light = n; assert.equal(radius(S), r); }
  give(S, 1, 'frapper');
  assert.throws(() => perform(S, 1, { t: 'card', h: 1, i: 0, to: 'f1', boost: true }), /lumière/);
  S.light = 5;
  const T = perform(S, 1, { t: 'card', h: 1, i: 0, to: 'f1', boost: true }).state;
  assert.equal(T.light, 4 + 0); assert.equal(T.shadow, S.shadow + 1); assert.equal(foesOf(T.combat ?? { units: [] }).length, 0);
});

test('Nyra : sournoise dans le noir ou si un allié touche la cible, jamais d’embrasement', () => {
  const S = arena(['nyra', 'aldric'], ['veilleur', 'arbaletrier'], { at: { h0: 0, h1: 48, f1: 1, f2: 4 } });
  S.combat.lantern = { on: 'h1' };
  give(S, 0, 'sournoise');
  const hit = (at, lantern) => { const s = structuredClone(S); unit(s.combat, 'h1').c = at; s.combat.lantern = lantern; const before = unit(s.combat, 'f1').hp; return before - unit(perform(s, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state.combat, 'f1').hp; };
  const F = structuredClone(S); give(F, 0, 'frapper'); F.combat.lantern = { on: 'h0' };
  assert.throws(() => perform(F, 0, { t: 'card', h: 0, i: 0, to: 'f1', boost: true }), /Nyra/);
  assert.equal(hit(48, { on: 'h1' }), 6); // dans le noir
  assert.equal(hit(48, { on: 'h0' }), 3); // éclairée et seule
  assert.equal(hit(2, { on: 'h0' }), 6); // éclairée, mais un allié touche la cible
  assert.notEqual(plan(S, unit(S.combat, 'f2')).hit, 'h0');
});

test('pièges : arrêtent et blessent, en marchant comme en étant poussé', () => {
  const S = arena(['aldric', 'nyra'], ['veilleur', 'concierge'], { at: { h0: 24, h1: 48, f1: 3, f2: 6 } });
  S.combat.traps = [{ c: 10, d: 5 }]; S.combat.last = 'h0';
  assert.equal(plan(S, unit(S.combat, 'f1')).hit, 'h0');
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.equal(unit(T.combat, 'f1').c, 10); assert.equal(unit(T.combat, 'f1').hp, 8); assert.equal(unit(T.combat, 'h0').hp, 26); assert.equal(T.combat.traps.length, 0);
  const P = arena(['aldric', 'nyra'], ['veilleur', 'concierge'], { at: { h0: 24, h1: 48, f1: 17, f2: 6 } });
  P.combat.traps = [{ c: 10, d: 99 }]; give(P, 0, 'onde');
  const Q = perform(P, 0, { t: 'card', h: 0, i: 0 }).state;
  assert.equal(unit(Q.combat, 'f1'), undefined); assert.equal(Q.stats.kills, 1);
});

test('Ezekiel : embrase au mana dans le noir, et l’écho répète à moitié', () => {
  const S = arena(['ezekiel', 'aldric'], ['concierge'], { at: { h0: 0, h1: 48, f1: 1 } });
  S.combat.lantern = { on: 'h1' }; give(S, 0, 'eclair', 'echo', 'eclair');
  const hp = unit(S.combat, 'f1').hp; assert.throws(() => perform(S, 0, { t: 'card', h: 0, i: 1 }), /sort/);
  let T = perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1', boost: true }).state;
  assert.equal(unit(T.combat, 'f1').hp, hp - 6); assert.equal(T.light, S.light); assert.equal(unit(T.combat, 'h0').res, 1);
  T = perform(T, 0, { t: 'card', h: 0, i: 0 }).state;
  assert.equal(unit(T.combat, 'f1').hp, hp - 8);
  assert.throws(() => perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1', boost: true }), /lumière/);
});

test('Seraphine : ses cierges protègent, Dernier espoir relève sans braise', () => {
  const S = arena(['seraphine', 'aldric'], ['veilleur'], { at: { h0: 47, h1: 48, f1: 0 } });
  give(S, 0, 'lumiere', 'espoir'); Object.assign(unit(S.combat, 'h1'), { down: true, hp: 0 });
  let T = perform(S, 0, { t: 'card', h: 0, i: 1 }).state;
  assert.equal(unit(T.combat, 'h1').hp, 8); assert.equal(T.light, S.light);
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'h1' }).state; assert.equal(T.combat.candles.length, 1);
  unit(T.combat, 'f1').stun = true;
  T = perform(T, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.equal(unit(T.combat, 'h0').guard, 2);
});

test('Brom : la Rage monte avec les coups, il riposte et refuse de tomber', () => {
  const S = arena(['brom', 'aldric'], ['veilleur', 'concierge'], { at: { h0: 30, h1: 48, f1: 23, f2: 0 } });
  Object.assign(unit(S.combat, 'h0'), { hp: 3, thorn: 4, undying: true }); S.combat.last = 'h0';
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; const { state, events } = perform(T, 1, { t: 'ready', h: 1 });
  const b = unit(state.combat, 'h0'); assert.equal(b.hp, 1); assert.equal(b.down, false); assert.equal(unit(state.combat, 'f1').hp, 9);
  assert.ok(events.some((e) => e.text === '+1 Rage')); assert.equal(b.undying, false); assert.equal(b.thorn, 0);
  b.res = 2; give(state, 0, 'frapper'); T = perform(state, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(unit(T.combat, 'f1').hp, 9 - 5);
});

test('Morrigan : sacrifier une carte donne un Réactif, une fiole le dépense, le nuage ronge', () => {
  const S = arena(['morrigan', 'aldric'], ['concierge'], { at: { h0: 47, h1: 48, f1: 33 } });
  S.combat.lantern = { on: 'h0' }; give(S, 0, 'parer', 'acide', 'nuage', 'transmutation');
  let T = perform(S, 0, { t: 'step', h: 0, i: 0, cell: 46 }).state; assert.equal(unit(T.combat, 'h0').res, 2);
  const hp = unit(T.combat, 'f1').hp;
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state; assert.equal(unit(T.combat, 'f1').hp, hp - 5); assert.equal(unit(T.combat, 'h0').res, 1);
  assert.throws(() => perform(T, 0, { t: 'card', h: 0, i: 1 }), /Réactifs/);
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 39 }).state; assert.deepEqual(T.combat.clouds, [{ c: 39, n: 3, left: 3 }]);
});

test('Silas vise dans le noir, et sa marque sert à tout le monde', () => {
  const S = arena(['silas', 'aldric'], ['concierge'], { at: { h0: 30, h1: 10, f1: 9 } });
  S.light = 0; give(S, 0, 'marque', 'precis'); give(S, 1, 'frapper');
  assert.equal(lit(S, 9), false); const hp = unit(S.combat, 'f1').hp;
  let T = perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  T = perform(T, 1, { t: 'card', h: 1, i: 0, to: 'f1' }).state; assert.equal(unit(T.combat, 'f1').hp, hp - 4);
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state; assert.equal(unit(T.combat, 'f1').hp, hp - 10);
});

test('Vesper : les morts lui donnent des Âmes, ses rituels nourrissent le donjon', () => {
  const S = arena(['vesper', 'aldric'], ['rampant', 'concierge'], { at: { h0: 30, h1: 48, f1: 31, f2: 23 } });
  S.combat.lantern = { on: 'h0' }; unit(S.combat, 'f1').hp = 1; give(S, 0, 'rituel', 'morts');
  let T = perform(S, 0, { t: 'card', h: 0, i: 0 }).state;
  assert.equal(unit(T.combat, 'h0').res, 2); assert.equal(T.shadow, S.shadow + 2);
  const hp = unit(T.combat, 'f2').hp; T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f2' }).state;
  assert.equal(unit(T.combat, 'f2').hp, hp - 8); assert.equal(unit(T.combat, 'h0').res, 0);
});

test('Relais : actif seulement après un autre héros', () => {
  const S = arena(['silas', 'aldric'], ['concierge'], { at: { h0: 30, h1: 37, f1: 31 } });
  give(S, 0, 'marque', 'marque'); give(S, 1, 'parer');
  let T = perform(S, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state; assert.equal(unit(T.combat, 'h0').hand.length, 1);
  T = perform(T, 1, { t: 'card', h: 1, i: 0 }).state;
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state; assert.equal(unit(T.combat, 'h0').hand.length, 1);
});

test('Plaque et Rempart absolu protègent', () => {
  const S = arena(['aldric', 'seraphine'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
  S.combat.last = 'h1'; S.combat.wall = 'h0'; S.combat.lantern = { on: 'h0' };
  assert.equal(plan(S, unit(S.combat, 'f1')).hit, 'h0');
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.equal(unit(T.combat, 'h0').hp, 26 - (7 - 3)); assert.equal(unit(T.combat, 'h0').plates, 2);
});

test('chute : Blessure, une carte à terre, puis relevé contre une braise', () => {
  const S = arena(['aldric', 'seraphine'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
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
  const S = arena(['aldric', 'seraphine'], ['veilleur'], { at: { h0: 30, h1: 31, f1: 24 } });
  S.heroes[1].wounds = 3; S.heroes[1].deck.push('pascal'); Object.assign(unit(S.combat, 'h1'), { hp: 1 }); S.combat.last = 'h1';
  let T = perform(S, 0, { t: 'ready', h: 0 }).state; T = perform(T, 1, { t: 'ready', h: 1 }).state;
  assert.ok(T.heroes[1].dead);
  T.floor.at = T.floor.rooms.find((r) => r.type === 'combat').c;
  unit(T.combat, 'f1').hp = 1; unit(T.combat, 'h0').c = 31; give(T, 0, 'frapper');
  T = perform(T, 0, { t: 'card', h: 0, i: 0, to: 'f1' }).state;
  assert.equal(T.heroes[1].dead, false); assert.notEqual(T.heroes[1].cls, 'seraphine'); assert.equal(T.stats.deaths.length, 1);
});

test('butin : Besoin passe avant Cupidité, la Rancune compense', () => {
  const S = createExpedition(team('aldric', 'seraphine', 'vesper'), 5);
  S.phase = 'loot'; S.step = { relic: 'suaire', votes: [null, null, null] };
  assert.throws(() => perform(S, 1, { t: 'loot', h: 1, v: 'need' }), /affinité/);
  let T = perform(S, 1, { t: 'loot', h: 1, v: 'greed' }).state;
  assert.equal(viewFor(T, 0).step.votes[1], 'secret');
  T = perform(T, 0, { t: 'loot', h: 0, v: 'need' }).state;
  const { state, events } = perform(T, 2, { t: 'loot', h: 2, v: 'need' }), e = events.find((x) => x.t === 'loot');
  assert.ok([0, 2].includes(e.winner)); assert.ok(e.rolls.length >= 1);
  assert.equal(state.heroes[2 - e.winner].grudge, 1); assert.equal(state.heroes[e.winner].grudge, 0);
});

test('secret : mains, pioche, salles et intentions cachées ne fuitent pas', () => {
  const S = arena(['nyra', 'aldric'], ['veilleur', 'rampant'], { at: { h0: 0, h1: 48, f1: 3, f2: 47 } });
  S.combat.lantern = { on: 'h1' }; for (const f of foesOf(S.combat)) f.seen = false;
  const v = viewFor(S, 1), txt = JSON.stringify(v);
  assert.equal(v.combat.units[0].hand, null); assert.equal(v.combat.units[0].held, 5); assert.ok(v.combat.units[1].hand);
  assert.deepEqual(v.combat.units.find((u) => u.id === 'f1'), { id: 'f1', side: 'foe', c: 3, hidden: true, dark: true });
  assert.ok(v.combat.units.find((u) => u.id === 'f2').intent);
  assert.doesNotMatch(txt, /"rng"|"pool"/); assert.equal(v.seed, null); assert.equal(v.heroes[0].deck, null); assert.equal(v.next, null);
  assert.ok(v.floor.rooms.some((r) => r.type === null));
});

test('fuite : les ennemis restent dans la salle', () => {
  let S = createExpedition(team('aldric', 'seraphine'), 11);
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
        for (const u of S.combat.units) { assert.ok(u.hp >= 0 && u.hp <= u.max); if (u.side === 'hero') assert.equal(u.hand.length + u.draw.length + u.disc.length + u.used.length + S.combat.units.reduce((s, f) => s + (f.loot ?? []).filter((l) => l.h === u.id).length, 0), S.heroes[u.h].deck.length, 'cartes perdues'); }
      }
      viewFor(S, 0);
    }
    return JSON.stringify(S);
  };
  const sets = [['aldric', 'nyra'], ['ezekiel', 'seraphine'], ['brom', 'morrigan', 'silas', 'vesper'], ['vesper', 'nyra', 'morrigan'], ['silas', 'ezekiel', 'brom']];
  for (let i = 0; i < 40; i++) { const r = run(i, sets[i % 5]); if (i < 5) assert.equal(r, run(i, sets[i % 5])); }
});

test('panneau des effets : lit la vue d’un autre joueur, et suit l’état réel du héros', () => {
  const S = arena(['aldric', 'vesper'], ['rampant']), u = unit(S.combat, 'h0'), names = (l) => l.map((x) => x.name);
  Object.assign(u, { guard: 5, rift: true, fire: 2, thorn: 4 }); S.combat.wall = 'h0'; S.heroes[0].wounds = 1;
  const E = effectsOn(viewFor(S, 1), 0);
  for (const n of ['Garde', 'Plaques', 'Riposte', 'Rempart', 'Porte la lanterne']) assert.ok(names(E.good).includes(n), n);
  for (const n of ['Faille', 'Feu', 'Blessure']) assert.ok(names(E.bad).includes(n), n);
  Object.assign(u, { guard: 0, rift: false, fire: 0 });
  assert.ok(!names(effectsOn(viewFor(S, 1), 0).bad).some((n) => ['Faille', 'Feu'].includes(n)));
  for (const cls in HEROES) { const T = arena([cls, cls === 'aldric' ? 'nyra' : 'aldric'], ['rampant']); T.combat.slam = [unit(T.combat, 'h0').c]; const e = effectsOn(viewFor(T, 0), 0); assert.doesNotMatch(JSON.stringify(e), /undefined|NaN/, cls); }
});

test('avis : chacun montre sa préférence, seul le Porteur décide', () => {
  let S = createExpedition(team('aldric', 'nyra', 'brom'), 3); S.phase = 'event'; S.step = { id: 'morts', votes: [null, null, null] }; S.bearer = 0;
  S = perform(S, 1, { t: 'wish', h: 1, v: 'fouiller' }).state; S = perform(S, 2, { t: 'wish', h: 2, v: 'veiller' }).state;
  assert.deepEqual(viewFor(S, 0).step.wishes, [null, 'fouiller', 'veiller']); assert.equal(S.phase, 'event');
  S = perform(S, 1, { t: 'wish', h: 1, v: 'veiller' }).state; S = perform(S, 2, { t: 'wish', h: 2, v: 'veiller' }).state; // change d'avis ; redemander le même le retire
  assert.deepEqual(S.step.wishes, [null, 'veiller', null]);
  assert.throws(() => perform(S, 1, { t: 'wish', h: 2, v: 'veiller' })); assert.throws(() => perform(S, 1, { t: 'choose', h: 1, v: 'veiller' })); assert.throws(() => perform(S, 0, { t: 'wish', h: 0, v: 'veiller' }));
  assert.notEqual(perform(S, 0, { t: 'choose', h: 0, v: 'veiller' }).state.phase, 'event');
  S.step = { id: 'table', votes: [null, null, null] }; assert.throws(() => perform(S, 1, { t: 'wish', h: 1, v: 'manger' })); // un vote secret reste secret
});

test('changer d’avis : possible tant que la table attend quelqu’un', () => {
  const base = () => { const S = createExpedition(team('aldric', 'nyra'), 3); S.todo = []; return S; }, undo = (S, h) => perform(S, h, { t: 'undo', h }).state;
  let S = base(); S.phase = 'event'; S.step = { id: 'table', votes: [null, null] };
  S = undo(perform(S, 0, { t: 'choose', h: 0, v: 'manger' }).state, 0); assert.deepEqual(S.step.votes, [null, null]); assert.throws(() => undo(S, 0)); // rien à reprendre
  S = perform(S, 0, { t: 'choose', h: 0, v: 'jeuner' }).state; assert.throws(() => perform(S, 1, { t: 'undo', h: 0 })); // pas le choix d'un autre
  S = perform(S, 1, { t: 'choose', h: 1, v: 'manger' }).state; assert.throws(() => undo(S, 0), /Trop tard/);
  S = base(); S.phase = 'loot'; S.step = { relic: 'gant', votes: [null, null] }; S = undo(perform(S, 0, { t: 'loot', h: 0, v: 'need' }).state, 0); assert.equal(S.step.votes[0], null); assert.equal(S.heroes[0].relics.length, 0);
  S = base(); const deck = [...S.heroes[1].deck]; S.phase = 'reward'; S.step = { title: '', picks: [['serment'], ['ombre', 'nid']], done: [false, false] };
  S = perform(S, 1, { t: 'take', h: 1, i: 0 }).state; assert.equal(S.heroes[1].deck.length, 11); assert.equal(viewFor(S, 0).step.took[1], null); // le choix d'un autre reste caché
  S = undo(S, 1); assert.deepEqual([...S.heroes[1].deck].sort(), deck.sort()); assert.equal(S.step.done[1], false);
  S = undo(perform(S, 1, { t: 'take', h: 1, i: null }).state, 1); assert.equal(S.heroes[1].deck.length, 10);
});

test('carte : sans la lanterne, on montre la porte qu’on préfère', () => {
  let S = createExpedition(team('aldric', 'nyra'), 3); S.bearer = 0; const open = viewFor(S, 1).floor.rooms.filter((r) => r.open).map((r) => r.c);
  S = perform(S, 1, { t: 'wish', h: 1, room: open[0] }).state; assert.deepEqual(viewFor(S, 0).floor.wishes, [null, open[0]]); assert.equal(S.phase, 'map');
  assert.throws(() => perform(S, 0, { t: 'wish', h: 0, room: open[0] })); assert.throws(() => perform(S, 1, { t: 'wish', h: 1, room: 999 })); assert.throws(() => perform(S, 1, { t: 'go', room: open[0] }));
  assert.deepEqual(perform(S, 1, { t: 'wish', h: 1, room: open[0] }).state.wishes, [null, null]);
  assert.equal(perform(S, 0, { t: 'go', room: open[0] }).state.wishes, null);
});
test('textes de cartes : ni valeur nulle, ni accord faux, affûtée ou non', () => {
  for (const c of Object.values(CARDS)) for (const ref of c.up ? [c.id, `${c.id}+`] : [c.id]) for (const k of ['text', 'relay', 'sly', 'dose', 'boost']) {
    if (c[k]) assert.doesNotMatch(fill(ref, c[k]), /undefined|\{|\b0 |\b1 (dégâts|points|cartes|ombres|Réactifs)|\b[2-9] (dégât|carte|ombre|Réactif)(?![\p{L}])/u, `${ref} ${k}`);
  }
  assert.equal(fill('ombre', CARDS.ombre.text), 'Déplace-toi de 3 à travers les ennemis.');
});
test('un vote secret se raconte avec les mots du choix, pas ses noms de code', () => {
  let S = createExpedition(team('aldric', 'nyra', 'brom'), 3); S.phase = 'event'; S.step = { id: 'table', votes: [null, null, null] };
  S = perform(S, 0, { t: 'choose', h: 0, v: 'manger' }).state; S = perform(S, 1, { t: 'choose', h: 1, v: 'jeuner' }).state;
  const tale = perform(S, 2, { t: 'choose', h: 2, v: 'jeuner' }).events.find((e) => e.t === 'tale');
  assert.deepEqual(tale.votes, ['Manger', 'Se méfier', 'Se méfier']); assert.match(tale.text, /^Aldric mange et reprend/);
});

// --- Étage 2, la Nef inverse ---------------------------------------------------------------
/** Une expédition arrivée en bas de l'escalier. */
const below = (S, v = 'descend') => { S.phase = 'climb'; S.step = { down: true, wishes: S.heroes.map(() => null) }; return perform(S, S.heroes[S.bearer].seat, { t: v }).state; };
/** Un combat posé à la main : ennemis voulus, plateau éclairé. */
const fight = (S, types, kind = 'fight') => { S.phase = 'combat'; begin(S, [], { kind, plan: 0, foes: types.map((type) => ({ type })) }); S.combat.bright = true; for (const u of S.combat.units) u.seen = true; return S; };
const by = (S, type) => S.combat.units.find((u) => u.type === type);

test('Nef : plans jouables, chaque ennemi peut atteindre les héros', () => {
  for (const rows of [...NAVES, CHOIR_PLAN]) {
    assert.ok(rows.every((r) => r.length === 7)); const free = (x, y) => rows[y]?.[x] !== undefined && !'#L'.includes(rows[y][x]), flat = rows.flatMap((r, y) => [...r].map((k, x) => [k, x, y]));
    const start = flat.find(([k]) => k === 'h'), seen = new Set([start.slice(1).join()]), go = [start.slice(1)];
    while (go.length) { const [x, y] = go.pop(); for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (free(a, c) && !seen.has(`${a},${c}`)) { seen.add(`${a},${c}`); go.push([a, c]); } }
    for (const [k, x, y] of flat) if ('fXBTSEh'.includes(k)) assert.ok(seen.has(`${x},${y}`), `${k} isolé en ${x},${y}`);
    if (rows !== CHOIR_PLAN) assert.ok(flat.filter(([k]) => k === 'h').length >= 2 && flat.filter(([k]) => k === 'f').length >= 4);
  }
});

test('escalier : avis visibles, seul le Porteur décide, on descend une fois puis on remonte deux étages', () => {
  let S = createExpedition(team('aldric', 'nyra'), 4); S.bearer = 0; S.phase = 'climb'; S.step = { down: true, wishes: [null, null] }; S.heroes[0].hp = 5;
  S = perform(S, 1, { t: 'wish', h: 1, v: 'descend' }).state; assert.equal(viewFor(S, 0).step.wishes[1], 'descend');
  assert.equal(perform(S, 1, { t: 'wish', h: 1, v: 'descend' }).state.step.wishes[1], null, 'retoucher son avis le retire');
  assert.throws(() => perform(S, 1, { t: 'descend' })); const top = S.floor;
  S = perform(S, 0, { t: 'descend' }).state;
  assert.equal(S.depth, 2); assert.equal(S.phase, 'map'); assert.deepEqual(S.floors, [top]); assert.ok(S.heroes[0].hp > 5); assert.equal(viewFor(S, 1).depth, 2);
  S.phase = 'climb'; S.step = { down: false, wishes: [null, null] }; assert.throws(() => perform(S, 0, { t: 'descend' }));
  const out = () => { const g = S.combat.gate; assert.throws(() => perform(S, 0, { t: 'exit', h: 0 }), /herse/); g.done = g.need; for (const h of [0, 1]) { const u = unit(S.combat, `h${h}`); u.c = S.combat.exit.find((c) => !S.combat.units.some((o) => o !== u && !o.out && o.c === c)) ?? S.combat.exit[0]; S = perform(S, h, { t: 'exit', h }).state; } };
  S = perform(S, 0, { t: 'climb' }).state; assert.equal(S.combat.kind, 'ascent'); out();
  assert.equal(S.phase, 'climb'); assert.equal(S.depth, 1); assert.equal(S.step.down, false, 'on ne redescend pas'); assert.deepEqual(S.floor, top);
  S = perform(S, S.heroes[S.bearer].seat, { t: 'climb' }).state; out(); assert.equal(S.phase, 'end'); assert.ok(S.ended.won); assert.equal(S.ended.depth, 2);
});

test('parties commencées avant l’étage 2 : elles continuent', () => {
  const S = createExpedition(team('brom', 'silas'), 9); delete S.depth; delete S.floors; assert.equal(viewFor(S, 0).depth, 1);
  let T = S, n = 0; while (T.phase !== 'end' && n++ < 3000) { let a, s = -1; while (!a && ++s < 2) a = botMove(T, s, true); T = perform(T, s, a).state; } assert.equal(T.phase, 'end');
});

test('Nef : Choriste, Pénitent, Reliquaire, Bedeau, Ossuaire suivent leur règle', () => {
  let S = fight(below(createExpedition(team('aldric', 'nyra'), 3)), ['penitent', 'choriste']); const P = by(S, 'penitent'), me = unit(S.combat, 'h0');
  P.intent = { act: 'strike', dmg: FOES.penitent.dmg }; const strong = plan(S, P).dmg; by(S, 'choriste').stun = true; assert.equal(plan(S, P).dmg, strong - 1, 'le chant donne +1');
  P.c = me.c - 7; me.plates = 0; me.guard = 0; give(S, 0, 'frapper'); const hp = me.hp; S = perform(S, 0, { t: 'card', h: 0, i: 0, to: P.id, boost: false }).state; assert.equal(unit(S.combat, 'h0').hp, hp - 2, 'le frapper coûte 2');

  S = fight(below(createExpedition(team('aldric', 'nyra'), 3)), ['reliquaire']); let R = by(S, 'reliquaire'), v = unit(S.combat, 'h0'); R.c = v.c - 7; v.disc = [v.draw.pop()]; S.combat.last = 'h0';
  v.ready = true; S = perform(S, 1, { t: 'ready', h: 1 }).state; R = by(S, 'reliquaire'); assert.equal(R.loot?.length, 1, 'une carte volée'); v = unit(S.combat, `${R.loot[0].h}`); const lost = R.loot[0].ref, owner = v.h;
  assert.equal(v.hand.length + v.draw.length + v.disc.length + v.used.length, S.heroes[owner].deck.length - 1); R.hp = 1; R.guard = 0; const k = unit(S.combat, 'h0'); R.c = k.c - 7; give(S, 0, 'frapper'); const ev = perform(S, 0, { t: 'card', h: 0, i: 0, to: R.id, boost: false }).events; assert.ok(ev.some((e) => e.text === `Rendue : ${card(lost).name}`));

  S = fight(below(createExpedition(team('aldric', 'nyra'), 3)), ['bedeau']); const B = by(S, 'bedeau'); B.c = 3 + 7 * 3; const w = S.combat.w; for (const h of [0, 1]) Object.assign(unit(S.combat, `h${h}`), { c: 7 * 7 + 3 + h * 2, ready: h === 0 }); const was = unit(S.combat, 'h0').c; S.combat.walls = []; B.intent = { act: 'hook', dmg: 4 }; B.seen = true;
  const pulled = perform(S, 1, { t: 'ready', h: 1 }).events.find((e) => e.t === 'move' && e.forced); assert.ok(pulled, 'un héros est tiré'); assert.ok(pulled.path.length <= 3 && Math.floor(pulled.path.at(-1) / w) < Math.floor(was / w));

  S = fight(below(createExpedition(team('aldric', 'nyra'), 3)), ['ossuaire']); const O = by(S, 'ossuaire'); O.c = unit(S.combat, 'h0').c - 7; O.hp = 1; give(S, 0, 'frapper'); S = perform(S, 0, { t: 'card', h: 0, i: 0, to: O.id, boost: false }).state;
  assert.deepEqual(foesOf(S.combat).map((u) => [u.type, u.hp, u.intent.act]), [['rampant', 4, 'rise'], ['rampant', 4, 'rise']], 'il se scinde, et les Rampants n’attaquent pas tout de suite');
});

test('Le Chœur : partition annoncée, chant brisé par les dégâts, voix reprises, dernière voix double', () => {
  let S = fight(below(createExpedition(team('aldric', 'nyra'), 6)), ['basse', 'tenor', 'soprano'], 'boss'); S.combat.bright = false; let C = S.combat;
  const V = viewFor(S, 0).combat; assert.equal(V.score.length, 4); const singer = C.units.find((u) => u.intent?.act === 'song'); assert.equal(FOES[singer.type].voice, V.score[0]); assert.ok(V.units.find((u) => u.id === singer.id).intent.need > 0);
  const next = C.score[1]; singer.c = unit(C, 'h0').c - 7; singer.intent.took = singer.intent.need - 1; give(S, 0, 'frapper'); let r = perform(S, 0, { t: 'card', h: 0, i: 0, to: singer.id, boost: false }); assert.ok(r.events.some((e) => e.t === 'hush')); S = r.state;
  unit(S.combat, 'h0').ready = true; r = perform(S, 1, { t: 'ready', h: 1 }); assert.ok(!r.events.some((e) => e.t === 'song'), 'un chant brisé ne part pas'); S = r.state; assert.equal(S.combat.score[0], next, 'la partition avance');
  C = S.combat; const [a, b] = foesOf(C).filter((u) => FOES[u.type].voice && u.intent.act !== 'song'); for (const u of [a, b]) { C.units.splice(C.units.indexOf(u), 1); } for (const h of [0, 1]) Object.assign(unit(C, `h${h}`), { hp: 20, ready: h === 0 });
  S = perform(S, 1, { t: 'ready', h: 1 }).state; const last = foesOf(S.combat).find((u) => FOES[u.type].voice); assert.equal(S.combat.sung, 2); assert.equal(last.intent.songs.length, 2);
  const c0 = last.c; give(S, 1, 'frapper'); assert.equal(FOES[last.type].mv, 0); S = perform(S, 1, { t: 'ready', h: 1 }).state; assert.ok(S.combat === null || unit(S.combat, last.id)?.c === c0, 'il ne bouge jamais');
});

test('événements de la Nef', () => {
  const at = (id, o = {}) => { const S = below(createExpedition(team('aldric', 'nyra'), 8)); S.bearer = 0; S.phase = 'event'; S.step = { id, votes: [null, null], wishes: [null, null] }; return Object.assign(S, o); };
  let S = at('confession'); S = perform(S, 0, { t: 'choose', h: 0, v: 'avouer' }).state; const hp = S.heroes[0].hp; S = perform(S, 1, { t: 'choose', h: 1, v: 'taire' }).state; assert.equal(S.heroes[0].hp, hp - 4); assert.equal(S.heroes[0].deck.filter((c) => c.endsWith('+')).length, 1); assert.equal(S.heroes[1].deck.filter((c) => c.endsWith('+')).length, 0);
  S = at('tronc', { light: 1 }); assert.throws(() => perform(S, 0, { t: 'choose', h: 0, v: 'donner' })); S.light = 6; S = perform(S, 0, { t: 'choose', h: 0, v: 'donner' }).state; assert.equal(S.light, 4); assert.equal(S.phase, 'reward'); for (const p of S.step.picks) assert.equal(new Set(p).size, 3);
  S = perform(at('tronc'), 0, { t: 'choose', h: 0, v: 'forcer' }).state; assert.equal(S.phase, 'loot');
  S = perform(at('enfant', { light: 3 }), 0, { t: 'choose', h: 0, v: 'prendre' }).state; assert.equal(S.light, 7); S = perform(at('enfant'), 0, { t: 'choose', h: 0, v: 'raccompagner' }).state; assert.ok(S.floor.rooms.every((r) => r.known));
});

test('automate : il contourne un mur pour sortir, au lieu d’attendre derrière', () => {
  const S = createExpedition(team('aldric', 'seraphine'), 1); S.phase = 'combat'; S.floor.rooms.find((r) => r.type === 'combat').done = true;
  begin(S, [], { kind: 'ascent', foes: [], plan: 0 }); const C = S.combat; C.walls = [23, 24, 25]; C.exit = [2, 3, 4]; C.traps = []; unit(C, 'h0').c = 31; unit(C, 'h1').c = 30;
  let T = S, n = 0; while (T.combat && T.combat.round <= 4 && n++ < 200) { let a, s = -1; while (!a && ++s < 2) a = botMove(T, s); T = perform(T, s, a).state; }
  assert.equal(T.combat, null); assert.ok(T.ended.won);
});

test('Remontée : sacrifier sa main ne suffit plus, la herse prend un cran par héros et par manche', () => {
  let S = createExpedition(team('aldric', 'seraphine'), 1); S.phase = 'combat'; S.floor.rooms.find((r) => r.type === 'combat').done = true;
  begin(S, [], { kind: 'ascent', foes: [], plan: 0 }); const C = S.combat; assert.deepEqual(C.gate, { done: 0, need: 6 }); C.exit = [2, 3, 4]; unit(C, 'h0').c = 2; unit(C, 'h1').c = 11;
  for (const h of [0, 1]) { S = perform(S, h, { t: 'gate', h }).state; assert.equal(unit(S.combat, `h${h}`).pa, 2); assert.throws(() => perform(S, h, { t: 'gate', h }), /cran/); }
  assert.throws(() => perform(S, 0, { t: 'exit', h: 0 }), /herse/); S = perform(S, 0, { t: 'ready', h: 0 }).state; S = perform(S, 1, { t: 'ready', h: 1 }).state;
  assert.equal(S.combat.round, 2); assert.equal(foesOf(S.combat).length, 1, 'un renfort arrive'); S = perform(S, 0, { t: 'gate', h: 0 }).state; assert.equal(S.combat.gate.done, 3);
  S.combat.gate.done = 6; S = perform(S, 0, { t: 'exit', h: 0 }).state; assert.ok(unit(S.combat, 'h0').out);
  const old = createExpedition(team('aldric', 'seraphine'), 1); old.phase = 'combat'; begin(old, [], { kind: 'ascent', foes: [], plan: 0 }); delete old.combat.gate; unit(old.combat, 'h0').c = old.combat.exit[0]; assert.ok(perform(old, 0, { t: 'exit', h: 0 }).state, 'une partie d’avant la herse continue');
});

test('Le Chœur : le crescendo monte après chaque chant, retombe quand on en brise un, et deux voix chantent ensemble', () => {
  let S = fight(below(createExpedition(team('aldric', 'nyra'), 6)), ['basse', 'tenor', 'soprano'], 'boss');
  const turn = () => { for (const h of [0, 1]) { Object.assign(unit(S.combat, `h${h}`), { hp: 60, max: 60, down: false }); } for (const h of [0, 1]) S = perform(S, h, { t: 'ready', h }).state; };
  turn(); assert.equal(S.combat.cresc, 1); turn(); turn(); turn(); assert.equal(S.combat.cresc, 3, 'plafond');
  const u = foesOf(S.combat).find((x) => x.intent.act === 'song'); u.c = unit(S.combat, 'h0').c - 7; u.hp = 30; u.intent.took = u.intent.need - 1; give(S, 0, 'frapper'); S = perform(S, 0, { t: 'card', h: 0, i: 0, to: u.id, boost: false }).state; assert.equal(S.combat.cresc, 0);
  S.combat.units.splice(S.combat.units.findIndex((x) => x.id === u.id), 1); turn(); assert.equal(S.combat.sung, 2); assert.equal(foesOf(S.combat).filter((x) => x.intent.act === 'song').length, 2, 'un chant chacun');
});

// --- Étage 3, la Forge du couchant
const forge = (types, kind, ...cls) => { const S = createExpedition(team(...(cls.length ? cls : ['aldric', 'morrigan'])), 5); S.depth = 3; return fight(S, types, kind); };
const put = (S, where) => { for (const [id, c] of Object.entries(where)) unit(S.combat, id).c = c; };
/** Tous les héros finissent leur manche sans rien jouer. */
const rest = (S) => S.heroes.reduce((T, h) => (T.phase === 'combat' ? perform(T, h.seat, { t: 'ready', h: h.seat }).state : T), S);
const safe = (S, foes = 500) => { for (const u of S.combat.units) { u.max = u.side === 'hero' ? 500 : foes; u.hp = u.max; } };

test('Forge : chaque plan se traverse, du seuil au fond', () => {
  for (const plan of [...FORGES, LAMP_PLAN]) {
    assert.ok(plan.length === 9 && plan.every((r) => r.length === 7), plan.join('/'));
    const solid = (c) => '#LR'.includes(plan[Math.floor(c / 7)][c % 7]), seen = new Set([59]), todo = [59];
    while (todo.length) { const c = todo.pop(); for (const n of [c - 7, c + 7, c % 7 ? c - 1 : -1, c % 7 < 6 ? c + 1 : -1]) if (n >= 0 && n < 63 && !solid(n) && !seen.has(n)) { seen.add(n); todo.push(n); } }
    for (let c = 0; c < 63; c++) if (!solid(c)) assert.ok(seen.has(c), `case ${c} isolée : ${plan.join('/')}`);
  }
});
test('Forge : chaque ennemi, objet et événement cité existe', () => {
  const F = FLOORS[3];
  for (const t of [...F.pool, ...F.elite, ...F.chase, ...F.boss, F.filler]) assert.ok(FOES[t], t);
  for (const d of [1, 2]) for (const k of ['title', 'text', 'go', 'gain']) assert.ok(FLOORS[d].stairs[k], `${d} ${k}`);
});
test('Une case brûlante éclaire et blesse de 3 en fin de manche', () => {
  let S = forge(['forgeur']); safe(S); S.combat.bright = false;
  put(S, { h0: 17, h1: 62 }); by(S, 'forgeur').c = 0;
  assert.ok(S.combat.burn.some((k) => k.c === 17) && lit(S, 17));
  const before = S.combat.units.find((u) => u.id === 'h0').hp; by(S, 'forgeur').root = true; by(S, 'forgeur').stun = true;
  S = rest(S); assert.equal(before - unit(S.combat, 'h0').hp, 3);
});
test('La Coulée laisse une traînée, qui s’éteint après la manche suivante', () => {
  let S = forge(['coulee']); safe(S); put(S, { h0: 58, h1: 62 }); by(S, 'coulee').c = 37; // hors de portée
  const old = S.combat.burn.length; S = rest(S);
  assert.ok(S.combat.burn.length > old, 'des cases brûlent'); assert.ok(S.combat.burn.some((k) => k.c === 37));
  by(S, 'coulee').type = 'forgeur'; S = rest(S); S = rest(S);
  assert.equal(S.combat.burn.filter((k) => k.left < 90).length, 0);
});
test('Le Forgeur chauffe tant qu’on ne le blesse pas', () => {
  let S = forge(['forgeur']); safe(S); put(S, { h0: 58, h1: 62 }); S = rest(S); S = rest(S);
  const u = by(S, 'forgeur'); assert.ok(u.heat >= 2, `chaleur ${u.heat}`);
  const d = plan(S, u).dmg; u.sore = true; S = rest(S); assert.equal(by(S, 'forgeur').heat, 0); assert.ok(plan(S, by(S, 'forgeur')).dmg < d);
});
test('L’Aveugle-né double ses coups sur un héros dans le noir', () => {
  const S = forge(['aveugle']); S.combat.bright = false; S.combat.burn = []; S.combat.lantern.on = 'h0'; put(S, { h0: 58, h1: 1 }); const u = by(S, 'aveugle'); u.c = 9;
  assert.ok(!lit(S, 1)); const p = plan(S, u); assert.equal(p.hit, 'h1'); const dark = p.dmg;
  S.combat.bright = true; assert.equal(dark, plan(S, u).dmg * 2);
});
test('Le Chaînier lie deux héros, et la moitié des dégâts passe à l’autre', () => {
  let S = forge(['chainier']); safe(S); put(S, { h0: 30, h1: 32 }); by(S, 'chainier').c = 23;
  S = rest(S); const u = by(S, 'chainier'); assert.deepEqual([...u.bind].sort(), ['h0', 'h1']);
  const [a, b] = ['h0', 'h1'].map((id) => 500 - unit(S.combat, id).hp); assert.ok(a + b > 0);
  const hp = ['h0', 'h1'].map((id) => unit(S.combat, id).hp); S = rest(S); const lost = ['h0', 'h1'].map((id, i) => hp[i] - unit(S.combat, id).hp);
  assert.ok(Math.min(...lost) > 0, `les deux souffrent : ${lost}`);
  assert.deepEqual(viewFor(S, 0).combat.ties.length, 1); assert.ok(effectsOn({ heroes: S.heroes, combat: viewFor(S, 0).combat, bearer: 0 }, 0).bad.some((e) => e.name === 'Enchaîné'));
  by(S, 'chainier').hp = 0; S.combat.units = S.combat.units.filter((x) => x.side === 'hero'); assert.equal(viewFor(S, 0).combat.ties.length, 0);
});
test('Le Mineur brûle une ombre du donjon pour couvrir les siens', () => {
  let S = forge(['mineur', 'forgeur']); safe(S); put(S, { h0: 58, h1: 62 }); S.shadow = 2;
  S = rest(S); assert.equal(S.shadow, 1); assert.equal(by(S, 'forgeur').guard, 4);
  S.shadow = 0; assert.equal(plan(S, by(S, 'mineur')).act, 'strike');
});
test('L’Allumeur éteint le réverbère marqué, sauf s’il est gardé', () => {
  for (const guarded of [true, false]) {
    let S = forge(['allumeur'], 'boss'); safe(S); const k = S.combat.posts.find((x) => x.marked); assert.ok(k, 'un réverbère est marqué');
    put(S, { h0: guarded ? k.c + 7 : 56, h1: 62 }); by(S, 'allumeur').stun = true; const dmg = plan(S, { ...by(S, 'allumeur'), stun: false }).dmg;
    S = rest(S); assert.equal(S.combat.posts.find((x) => x.c === k.c).on, guarded);
    assert.equal(S.combat.units.some((u) => u.type === 'aveugle'), !guarded);
    if (!guarded) { const b = by(S, 'allumeur'); S.combat.slam = []; b.intent = { act: 'strike', dmg }; assert.ok(plan(S, b).dmg > dmg); }
  }
});
test('Rallumer un réverbère coûte 1 PA et 1 braise', () => {
  let S = forge(['allumeur'], 'boss'); const k = S.combat.posts[2]; k.on = false; put(S, { h0: k.c + 7 }); const light = S.light;
  S = perform(S, 0, { t: 'relight', h: 0, c: k.c }).state; assert.ok(S.combat.posts[2].on); assert.equal(S.light, light - 1); assert.equal(unit(S.combat, 'h0').pa, 2);
  assert.throws(() => perform(S, 0, { t: 'relight', h: 0, c: k.c })); S.combat.posts[0].on = false; assert.throws(() => perform(S, 0, { t: 'relight', h: 0, c: S.combat.posts[0].c }), /côté/);
});
test('Au dernier tiers, l’Allumeur souffle tout et présente l’addition, plafonnée', () => {
  let S = forge(['allumeur'], 'boss'); safe(S); S.stats.spent = 300; by(S, 'allumeur').hp = 100; S = rest(S);
  assert.equal(S.combat.stage, 3); assert.ok(S.combat.posts.every((k) => !k.on)); assert.equal(S.combat.toll, 4); assert.ok(viewFor(S, 0).combat.might >= 8);
});
test('Blessé, l’Allumeur vise le Porteur et lui prend une braise', () => {
  let S = forge(['allumeur'], 'boss'); safe(S); const b = by(S, 'allumeur'); b.hp = 300; S = rest(S); assert.equal(S.combat.stage, 2);
  S.combat.lantern.on = 'h1'; put(S, { h0: 30, h1: 32 }); by(S, 'allumeur').c = 24; S.combat.slam = []; by(S, 'allumeur').intent = { act: 'strike', dmg: 7 }; S.light = 6;
  assert.equal(plan(S, by(S, 'allumeur')).hit, 'h1'); S = rest(S); assert.equal(S.light, 5); assert.equal(S.combat.stolen, 1);
});
test('On descend deux fois, puis il faut remonter trois étages', () => {
  let S = below(below(createExpedition(team('brom', 'silas'), 3))); assert.equal(S.depth, 3); assert.equal(S.floors.length, 2);
  S.phase = 'climb'; S.step = { down: false, wishes: [null, null] };
  for (let n = 3; n; n--) { assert.equal(S.depth, n); S = perform(S, S.heroes[S.bearer].seat, { t: 'climb' }).state; assert.equal(S.combat.kind, 'ascent');
    for (const u of S.combat.units) if (u.side === 'hero') u.c = S.combat.exit[u.h]; S.combat.gate.done = S.combat.gate.need;
    for (const h of S.heroes) S = perform(S, h.seat, { t: 'exit', h: h.seat }).state; }
  assert.equal(S.phase, 'end'); assert.ok(S.ended.won); assert.equal(S.ended.depth, 3);
});
test('Événements de la Forge : souvenirs, creuset, cloche', () => {
  const at = (id) => { const S = createExpedition(team('brom', 'silas'), 9); S.depth = 3; S.phase = 'event'; S.step = { id, votes: [null, null], wishes: [null, null] }; return S; }, say = (S, v) => perform(S, S.heroes[S.bearer].seat, { t: 'choose', h: S.bearer, v }).state;
  let S = at('marchand'); S.heroes[0].deck.push(Object.keys(CARDS).find((k) => CARDS[k].rar === 'rare')); const n = S.heroes[0].deck.length; S = say(S, 'souvenir'); assert.equal(S.heroes[0].deck.length, n - 1); assert.ok(S.todo.length + 1 >= 2);
  S = at('cloche'); S.shadow = 5; S = say(S, 'sonner'); assert.equal(S.shadow, 0); assert.ok(S.curses.embuscade);
  S = at('creuset'); for (const h of [0, 1]) S = perform(S, h, { t: 'choose', h, v: h ? 'retenir' : 'tremper' }).state; assert.equal(S.heroes[0].deck.filter((c) => c.endsWith('+')).length, 2); assert.equal(S.shadow, 0);
});
