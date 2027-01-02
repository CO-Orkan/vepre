// Le Registre : ce que chaque joueur garde d'une expédition à l'autre, dans son propre navigateur.
// Aucun affichage ici, et aucune confiance dans ce qui vient d'ailleurs : tout passe par `clean`.
import { CARDS, base } from './cards.js';
import { GLOOM, HEROES, PACKS } from './content.js';

export const KEY = 'vp-registre', RUNS = 60, GRAVES = 5, PACK_COST = 40, FEAT_GAIN = 10;

/** Étage d'où il faut remonter pour ouvrir le palier suivant des Ténèbres. */
export const gateOf = (gloom) => (gloom < 5 ? 2 : 3);
/** Part de vestiges en plus : un dixième par palier. */
export const bounty = (treasure, gloom) => Math.round(treasure * (1 + gloom / 10));

/** Exploits. `ok` reçoit { e: l'expédition finie, mine: mes héros, team, reg }. */
export const FEATS = {
  sortie: { name: 'De retour', text: 'Remonter vivant une première fois.', ok: ({ e }) => e.won },
  debout: { name: 'Personne à terre', text: 'Remonter sans qu’aucun héros soit tombé.', ok: ({ e, stats }) => e.won && stats.falls === 0 },
  nuit: { name: 'À tâtons', text: 'Remonter avec une lanterne vide.', ok: ({ e }) => e.won && e.light === 0 },
  mains: { name: 'Après vous', text: 'Remonter de l’étage 2 ou plus bas sans que personne ait pris un objet par Cupidité.', ok: ({ e, stats }) => e.won && e.depth > 1 && !stats.greed },
  quatre: { name: 'La table au complet', text: 'Remonter à quatre joueurs, sans laisser personne en bas.', ok: ({ e, team }) => e.won && new Set(team.map((h) => h.seat)).size === 4 && !e.graves.length },
  chaine: { name: 'De la même main', text: 'Retrouver en bas un de tes propres héros.', ok: ({ e, reg }) => e.tombs.some((t) => t.met && reg.graves.some((g) => g.id === t.id)) },
  veille: { name: 'Une braise pour les morts', text: 'Veiller un Précédent.', ok: ({ e }) => e.tombs.some((t) => t.rested && !t.beaten) },
  revenant: { name: 'Assis contre le mur', text: 'Vaincre un Revenant.', ok: ({ e }) => e.tombs.some((t) => t.beaten) },
  couchant: { name: 'La braise du fond', text: 'Éteindre l’Allumeur et remonter.', ok: ({ e }) => e.won && e.depth > 2 },
  penombre: { name: 'Sans se presser', text: 'Remonter de l’étage 2 ou plus bas au palier 5 des Ténèbres, ou au-delà.', ok: ({ e }) => e.won && e.depth > 1 && (e.gloom ?? 0) >= 5 },
  aube: { deep: true, name: 'Il a fait jour', text: 'Ramener le jour du fond.', ok: ({ e }) => !!e.dawn },
  plein: { deep: true, name: 'Plein jour', text: 'Ramener le jour avec les quatre morts à vos côtés.', ok: ({ e }) => e.dawn?.day >= 4 },
  personne: { deep: true, name: 'Personne ne manque', text: 'Ramener le jour sans que la table ait un seul mort à son compte.', ok: ({ e }) => !!e.dawn && e.dawn.kin === 0 },
  sanslune: { name: 'La nuit complète', text: 'Remonter de l’étage 3 au dernier palier des Ténèbres.', ok: ({ e }) => e.won && e.depth > 2 && (e.gloom ?? 0) >= GLOOM.length },
  huit: { name: 'Huit paires de bottes', text: 'Ramener au moins une fois chacun des huit héros.', ok: ({ reg }) => reg.home.length === Object.keys(HEROES).length },
};

export const blank = () => ({ v: 1, vestiges: 0, count: 0, runs: [], graves: [], feats: [], packs: [], home: [], gloom: 0, peace: [], dawns: 0 });
const text = (x, n = 40) => String(x ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, n);
const num = (x, max = 1e6) => (Number.isFinite(x) ? Math.max(0, Math.min(max, Math.floor(x))) : 0);
const list = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
const only = (x, allowed) => [...new Set(list(x, 50))].filter((k) => typeof k === 'string' && Object.hasOwn(allowed, k));
const ref = (r) => typeof r === 'string' && /^[a-z_]+\+?$/.test(r) && Object.hasOwn(CARDS, base(r)) && !CARDS[base(r)].dead;

/** Un Précédent tel qu'on accepte de le recevoir, ou null. */
export function cleanGrave(g) {
  if (!g || typeof g !== 'object' || !Object.hasOwn(HEROES, g.cls)) return null;
  const id = text(g.id, 24), deck = list(g.deck, 40).filter(ref);
  if (!id || deck.length < 4) return null;
  return { id, cls: g.cls, name: text(g.name, 32) || HEROES[g.cls].name, player: text(g.player, 16), deck, depth: Math.max(1, num(g.depth, 4)), where: text(g.where), by: text(g.by) || null, last: ref(g.last) ? g.last : null, at: num(g.at, 1e14), kills: num(g.kills, 999), robbed: num(g.robbed, 999) };
}
const cleanRun = (r) => (!r || typeof r !== 'object' || !text(r.id, 24) ? null : {
  id: text(r.id, 24), at: num(r.at, 1e14), won: !!r.won, dawn: !!r.dawn, gloom: num(r.gloom, GLOOM.length), depth: Math.max(1, num(r.depth, 4)), treasure: num(r.treasure, 9999), light: num(r.light, 10), rooms: num(r.rooms, 999), kills: num(r.kills, 9999),
  team: list(r.team, 4).filter((h) => h && Object.hasOwn(HEROES, h.cls)).map((h) => ({ cls: h.cls, name: text(h.name, 32), player: text(h.player, 16), me: !!h.me })),
  dead: list(r.dead, 12).filter((h) => h && Object.hasOwn(HEROES, h.cls)).map((h) => ({ cls: h.cls, name: text(h.name, 32), player: text(h.player, 16), where: text(h.where), by: text(h.by) || null, last: ref(h.last) ? h.last : null })),
});
/** Remet d'aplomb un Registre lu dans le navigateur ou reçu par code. */
export function clean(x) {
  if (!x || typeof x !== 'object' || x.v !== 1) return blank();
  const runs = list(x.runs, RUNS).map(cleanRun).filter(Boolean);
  return { v: 1, vestiges: num(x.vestiges), count: Math.max(runs.length, num(x.count, 99999)), runs, graves: list(x.graves, GRAVES).map(cleanGrave).filter(Boolean), feats: only(x.feats, FEATS), packs: only(x.packs, PACKS), home: only(x.home, HEROES),
    peace: list(x.peace, GRAVES).map(cleanGrave).filter(Boolean), dawns: num(x.dawns, 9999),
    gloom: Number.isFinite(x.gloom) ? num(x.gloom, GLOOM.length) : runs.some((r) => r.won && r.depth > 1) ? 1 : 0 }; // un Registre d'avant les Ténèbres garde le bénéfice de ses victoires
}

/** Inscrit une expédition finie. Sans effet si elle y est déjà. Renvoie { reg, fresh, gained, feats, opened, home } ; `home` : mes morts rentrés avec le jour. */
export function record(before, game, me, now = Date.now()) {
  const e = { graves: [], tombs: [], ...game.ended }, id = (game.seed >>> 0).toString(36), reg = structuredClone(before);
  const known = reg.runs.find((r) => r.id === id);
  if (known) return { reg, fresh: false, gained: 0, feats: [], opened: 0, home: [] };
  const team = game.heroes, mine = team.filter((h) => h.seat === me && !h.dead);
  if (e.won) for (const h of mine) if (!reg.home.includes(h.cls)) reg.home.push(h.cls);
  const won = Object.keys(FEATS).filter((k) => !reg.feats.includes(k) && FEATS[k].ok({ e, team, mine, stats: game.stats, reg }));
  reg.feats.push(...won);
  // Mes anciens morts : veillés ou vaincus, ils reposent et attendent au fond ; sinon on note ce qu'ils ont fait. Le jour ramène tout le monde.
  const home = e.dawn ? [...reg.graves, ...reg.peace] : [];
  if (e.dawn) { reg.graves = []; reg.peace = []; reg.dawns++; }
  reg.peace = [...reg.graves.filter((g) => e.tombs.some((t) => t.id === g.id && t.rested)), ...reg.peace].slice(0, GRAVES);
  reg.graves = reg.graves.flatMap((g) => { const t = e.tombs.find((x) => x.id === g.id); return !t ? [g] : t.rested ? [] : [{ ...g, kills: g.kills + (t.won ? 1 : 0), robbed: g.robbed + (t.robbed ? 1 : 0) }]; });
  const fallen = e.graves.filter((g) => g.seat === me).map((g) => cleanGrave({ ...g, at: now })).filter(Boolean);
  reg.graves = [...fallen.reverse(), ...reg.graves].slice(0, GRAVES);
  const tier = e.gloom ?? 0, opens = e.won && e.depth >= gateOf(tier) ? Math.min(GLOOM.length, tier + 1) : 0, opened = opens > reg.gloom ? opens : 0;
  reg.gloom = Math.max(reg.gloom, opens);
  const gained = bounty(num(e.treasure, 999), tier) + won.length * FEAT_GAIN;
  reg.vestiges += gained; reg.count++;
  reg.runs = [cleanRun({ id, at: now, won: e.won, dawn: !!e.dawn, gloom: tier, depth: e.depth, treasure: e.treasure, light: e.light, rooms: game.stats.rooms, kills: game.stats.kills, team: team.map((h) => ({ ...h, me: h.seat === me })), dead: e.graves }), ...reg.runs].slice(0, RUNS);
  return { reg, fresh: true, gained, feats: won, opened, home };
}
/** Ouvre un paquetage. Renvoie le nouveau Registre, ou null si c'est impossible. */
export const unlock = (reg, cls) => (!Object.hasOwn(PACKS, cls) || reg.packs.includes(cls) || reg.vestiges < PACK_COST ? null : { ...reg, vestiges: reg.vestiges - PACK_COST, packs: [...reg.packs, cls] });

// Code à copier : le Registre entier, lisible par un autre navigateur.
export const toCode = (reg) => `VEPRE1.${btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(reg))))}`;
export function fromCode(code) {
  try {
    const m = /^VEPRE1\.([A-Za-z0-9+/=]+)$/.exec(String(code).replace(/\s+/g, ''));
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))));
    return x?.v === 1 ? clean(x) : null;
  } catch { return null; }
}

/** Choisit qui l'expédition croisera : un par étage, deux au plus, de préférence à des joueurs différents. */
export function choose(lists, rnd = Math.random) {
  const out = [], piles = lists.map((l) => [...l]).filter((l) => l.length), seen = new Set();
  while (out.length < 2 && piles.some((l) => l.length)) {
    const fresh = piles.filter((l) => l.length && !l.used), from = fresh.length ? fresh : piles.filter((l) => l.length), l = from[Math.floor(rnd() * from.length)];
    const [g] = l.splice(Math.floor(rnd() * l.length), 1); l.used = true;
    if (!seen.has(g.id)) { seen.add(g.id); out.push(g); }
  }
  return out;
}
