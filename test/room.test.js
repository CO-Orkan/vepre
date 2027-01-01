import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, settleSigns } from '../docs/js/room.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function table(names, o = {}) {
  const room = new Room({ graceMs: 400, duelMs: 40, showMs: 5, botMs: 1, ...o });
  const conns = names.map((name) => { const c = { got: [], kicked: false, send: (m) => c.got.push(structuredClone(m)), kick() { c.kicked = true; }, get state() { return c.got.findLast((m) => m.t === 'state'); }, get error() { return c.got.findLast((m) => m.t === 'error')?.msg; }, get token() { return c.got.find((m) => m.t === 'welcome').token; } }; room.handle(c, { t: 'join', name }); return c; });
  return { room, conns };
}

test('pierre-feuille-ciseaux : deux signes éliminent, un ou trois font rejouer', () => {
  assert.deepEqual(settleSigns({ 0: 'pierre', 1: 'ciseaux' }), [0]);
  assert.deepEqual(settleSigns({ 0: 'pierre', 1: 'feuille' }), [1]);
  assert.deepEqual(settleSigns({ 0: 'ciseaux', 1: 'feuille', 2: 'feuille' }), [0]);
  assert.deepEqual(settleSigns({ 0: 'pierre', 1: 'pierre' }), [0, 1]);
  assert.deepEqual(settleSigns({ 0: 'pierre', 1: 'feuille', 2: 'ciseaux' }), [0, 1, 2]);
});

test('duel : secret, rejoué à égalité, le perdant gagne une Rancune', async () => {
  const { room, conns: [a, b] } = table(['Ana', 'Bob']);
  room.handle(b, { t: 'want', cls: 'nyra' });
  room.handle(a, { t: 'lock', cls: 'nyra' });
  assert.ok(a.state.duel);
  room.handle(a, { t: 'sign', v: 'pierre' });
  assert.equal(b.state.duel.mine, null); assert.equal(b.state.duel.shown, null); assert.deepEqual(b.state.duel.chosen, [0]);
  room.handle(b, { t: 'sign', v: 'pierre' });
  await wait(12);
  assert.equal(a.state.duel.round, 2);
  room.handle(a, { t: 'sign', v: 'pierre' }); room.handle(b, { t: 'sign', v: 'feuille' });
  assert.equal(a.state.duel.winner, 1);
  await wait(12);
  assert.equal(a.state.duel, null); assert.deepEqual(a.state.seats[1].locks, ['nyra']); assert.equal(a.state.seats[0].grudge, 1);
  room.handle(a, { t: 'lock', cls: 'nyra' });
  assert.match(a.error, /déjà perdu/);
  room.close();
});

test('duel : un héros déjà choisi se dispute, et le perdant garde son ancien héros', async () => {
  const { room, conns: [a, b, c] } = table(['Ana', 'Bob', 'Cleo']), fight = async (x, y, sx, sy) => { room.handle(x, { t: 'sign', v: sx }); room.handle(y, { t: 'sign', v: sy }); await wait(12); }, locks = () => room.seats.map((s) => s.locks.join());
  room.handle(a, { t: 'lock', cls: 'nyra' }); room.handle(b, { t: 'lock', cls: 'brom' });
  room.handle(b, { t: 'lock', cls: 'nyra' });
  assert.deepEqual(b.state.duel.all, [1, 0]); assert.deepEqual(locks(), ['nyra', 'brom', '']);
  await fight(b, a, 'pierre', 'feuille');
  assert.deepEqual(locks(), ['nyra', 'brom', '']); assert.equal(room.seats[1].grudge, 1);
  room.handle(b, { t: 'lock', cls: 'nyra' }); assert.equal(room.duel, null); // pas de second essai
  room.handle(c, { t: 'lock', cls: 'nyra' }); await fight(c, a, 'ciseaux', 'feuille');
  assert.deepEqual(locks(), ['', 'brom', 'nyra']);
  room.handle(a, { t: 'lock', cls: 'nyra' }); assert.equal(room.duel, null);
  room.handle(c, { t: 'free', cls: 'nyra' }); room.handle(a, { t: 'lock', cls: 'nyra' }); // libéré, il redevient libre pour tous
  assert.deepEqual(locks(), ['nyra', 'brom', '']);
  room.close();
});

test('duel : un joueur qui ne répond pas joue au hasard', async () => {
  const { room, conns: [a, b] } = table(['Ana', 'Bob']);
  room.handle(b, { t: 'want', cls: 'seraphine' }); room.handle(a, { t: 'lock', cls: 'seraphine' });
  for (let i = 0; i < 60 && room.duel; i++) await wait(15);
  assert.equal(room.duel, null); assert.equal(room.seats.filter((s) => s.locks[0] === 'seraphine').length, 1);
  room.close();
});

test('départ : règles du salon, seul avec deux héros', () => {
  const { room, conns: [a] } = table(['Ana']);
  room.handle(a, { t: 'lock', cls: 'aldric' }); room.handle(a, { t: 'start' });
  assert.match(a.error, /deux héros/);
  room.handle(a, { t: 'lock', cls: 'morrigan' }); room.handle(a, { t: 'start' });
  assert.equal(a.state.game.heroes.length, 2); assert.equal(a.state.game.solo, true);
});

test('reconnexion, reprise par l’automate, sauvegarde de l’hôte', async () => {
  const { room, conns: [a, b] } = table(['Ana', 'Bob']);
  room.handle(a, { t: 'lock', cls: 'aldric' }); room.handle(b, { t: 'lock', cls: 'seraphine' }); room.handle(b, { t: 'start' });
  assert.match(b.error, /hôte/);
  room.handle(a, { t: 'start' });
  room.disconnect(b);
  room.handle(a, { t: 'auto', seat: 1 });
  assert.match(a.error, /revenir/);
  await wait(480);
  room.handle(a, { t: 'auto', seat: 1 });
  assert.equal(a.state.seats[1].auto, true);
  const c = { got: [], send: (m) => c.got.push(m), kick() {} };
  room.handle(c, { t: 'join', token: b.token });
  assert.equal(c.got.at(-1).me, 1); assert.equal(c.got.at(-1).seats[1].auto, false);
  const saved = JSON.parse(JSON.stringify(room)), again = new Room({ saved });
  const d = { got: [], send: (m) => d.got.push(m), kick() {} };
  again.handle(d, { t: 'join', token: a.token });
  assert.deepEqual(d.got.at(-1).game, a.got.findLast((m) => m.t === 'state').game);
  room.close();
});
