import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpedition, perform } from '../docs/js/expedition.js';
import { begin, foeMax, foesTurn, schemeCost } from '../docs/js/combat.js';
import { SCHEMES, TRAITS } from '../docs/js/content.js';

const duo = [{ seat: 0, cls: 'aldric', player: 'Ana' }, { seat: 1, cls: 'seraphine', player: 'Bo' }];
/** Une lanterne vide : ouvrir une salle donne de l'ombre, et le Dessein choisi tombe. */
function strike(id) {
  const S = createExpedition(duo, 7), near = S.floor.rooms.find((r) => r.c === S.floor.at).doors[0], r = S.floor.rooms.find((x) => x.c === near);
  r.type = 'vide'; S.scheme = id; S.next = id === 'courant' ? 'renfort' : 'courant'; S.light = 5; S.shadow = schemeCost(S, id);
  const out = perform(S, 0, { t: 'go', room: near }); return { was: S, S: out.state, ev: out.events };
}
const fightWith = (curses, kind = 'fight', foes = Array.from({ length: 4 }, () => ({ type: 'rampant' })), more = {}) => {
  const S = createExpedition(duo, 7); Object.assign(S.curses, curses); Object.assign(S, more); begin(S, [], { kind, foes, plan: 0 }); return S;
};

test('Froid de cave, Fièvre et Faim des murs frappent tout de suite', () => {
  const cold = strike('froid'); assert.deepEqual(cold.S.heroes.map((h) => h.hp), cold.was.heroes.map((h) => h.hp - 4)); assert.ok(!cold.S.curses.froid);
  const sick = strike('fievre'); for (const h of sick.S.heroes) { assert.equal(h.wounds, 1); assert.ok(h.deck.includes('blessure')); }
  const hungry = strike('faim'); assert.equal(hungry.S.light, 5 - 1 - 2); assert.ok(hungry.S.curses.faim);
});
test('Le Froid de cave ne tue pas', () => {
  const S = createExpedition(duo, 7), near = S.floor.rooms.find((r) => r.c === S.floor.at).doors[0]; S.floor.rooms.find((x) => x.c === near).type = 'vide';
  S.scheme = 'froid'; S.next = 'courant'; S.shadow = schemeCost(S, 'froid'); S.heroes[0].hp = 2;
  assert.equal(perform(S, 0, { t: 'go', room: near }).state.heroes[0].hp, 1);
});
test('Chaque Dessein accompli durcit le gardien de l’étage, pas les autres', () => {
  const { S, ev } = strike('courant'); assert.equal(S.wrath, 1); assert.equal(ev.find((e) => e.t === 'scheme').wrath, 1);
  const calm = createExpedition(duo, 7), angry = { ...calm, wrath: 5 };
  assert.ok(foeMax(angry, { type: 'concierge' }) > foeMax(calm, { type: 'concierge' })); assert.equal(foeMax(angry, { type: 'rampant' }), foeMax(calm, { type: 'rampant' }));
});
test('Renfort : des ennemis entrent à la 2e manche, puis à la 4e', () => {
  const S = fightWith({ renfort: true }, 'fight', [{ type: 'rampant' }]), C = S.combat, count = () => C.units.filter((u) => u.side === 'foe').length, seen = {};
  for (let i = 0; i < 4 && !C.over; i++) { for (const u of C.units) if (u.side === 'hero') u.hp = u.max; const n = count(); foesTurn(S, []); seen[C.round] = count() - n; }
  assert.ok(seen[2] >= 2 && seen[4] >= 2, JSON.stringify(seen)); assert.equal(seen[3], 0); assert.ok(!S.curses.renfort);
});
test('Mue : la moitié des ennemis deviennent des élites, ou le gardien gagne un cinquième de vie', () => {
  const S = fightWith({ mue: true }); assert.equal(S.combat.units.filter((u) => u.side === 'foe' && TRAITS[u.trait]).length, 2); assert.ok(!S.curses.mue);
  const life = (c) => fightWith(c, 'boss', [{ type: 'concierge' }]).combat.units.find((u) => u.type === 'concierge').max;
  assert.ok(Math.abs(life({ mue: true }) / life({}) - 1.2) < 0.03);
});
test('Embuscade : même un bivouac cache un combat, commencé avec 1 PA de moins', () => {
  const S = createExpedition(duo, 7), near = S.floor.rooms.find((r) => r.c === S.floor.at).doors[0]; S.floor.rooms.find((x) => x.c === near).type = 'bivouac'; S.curses.embuscade = true;
  const T = perform(S, 0, { t: 'go', room: near }).state, pa = (X) => X.combat.units.find((u) => u.side === 'hero').pa;
  assert.equal(T.phase, 'combat'); assert.equal(pa(T), pa(fightWith({})) - 1); assert.ok(!T.caught && !T.curses.embuscade);
});
test('Chaque Dessein se lit : un nom, un coût, une phrase', () => { for (const k of Object.values(SCHEMES)) assert.ok(k.name && k.cost > 0 && k.text.endsWith('.')); });
