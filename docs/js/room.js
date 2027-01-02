// La table : sièges, choix des héros, duels, arbitrage. Vit dans le navigateur de l'hôte.
// Un "conn" est { send(message), kick() } : l'hôte lui-même, ou un joueur distant.
import { createExpedition, perform } from './expedition.js';
import { viewFor } from './view.js';
import { botMove } from './bot.js';
import { GLOOM, HEROES } from './content.js';
import { GRAVES, choose, cleanGrave } from './registry.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O, trop ambigus à dicter
export const MAX_SEATS = 4, SIGNS = ['pierre', 'feuille', 'ciseaux'];
export const EMOTES = ['Attends-moi !', 'Vas-y.', 'J’ai besoin d’aide', 'Viens dans la lumière', 'On économise !', 'Bien joué', 'Désolé…', 'On remonte ?'];

const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
export const newCode = () => Array.from({ length: 5 }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join('');
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const cleanName = (n) => String(n ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Anonyme';
const fail = (msg) => { throw Object.assign(new Error(msg), { userFacing: true }); };

/** Qui reste en lice ? Deux signes différents exactement : les perdants sortent. Sinon, on rejoue. */
export function settleSigns(picks) {
  const shown = [...new Set(Object.values(picks))];
  if (shown.length !== 2) return Object.keys(picks).map(Number);
  const [a, b] = shown, best = (SIGNS.indexOf(a) - SIGNS.indexOf(b) + 3) % 3 === 1 ? a : b;
  return Object.keys(picks).filter((k) => picks[k] === best).map(Number);
}

export class Room {
  /** Le siège 0 est toujours celui de l'hôte. `saved` restaure une table après un rechargement. */
  constructor({ code = newCode(), graceMs = 20_000, duelMs = 8000, showMs = 2600, botMs = 650, onChange = () => {}, saved = null } = {}) {
    Object.assign(this, { code: saved?.code ?? code, graceMs, duelMs, showMs, botMs, onChange, game: saved?.game ?? null, gloom: saved?.gloom ?? 0, duel: null });
    this.seats = (saved?.seats ?? []).map((s) => ({ ...s, conn: null, since: Date.now(), auto: false }));
  }

  toJSON() { return { code: this.code, game: this.game, gloom: this.gloom, seats: this.seats.map(({ name, token, want, locks, grudge, graves, packs, reach, peace, deep }) => ({ name, token, want, locks, grudge, graves, packs, reach, peace, deep })) }; }

  /** Point d'entrée unique des messages, locaux ou distants. */
  handle(conn, m) {
    if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'join') return this.join(conn, m);
      if (!conn.seat) return;
      const i = this.seats.indexOf(conn.seat);
      switch (m.t) {
        case 'leave': return this.leave(conn);
        case 'want': return this.#want(i, m.cls);
        case 'lock': return this.#lock(i, m.cls);
        case 'free': return this.#free(i, m.cls);
        case 'legacy': return this.#legacy(i, m);
        case 'gloom': return this.#gloom(i, m.v);
        case 'pack': return this.#pack(i, m.cls, m.v);
        case 'sign': return this.#sign(i, m.v);
        case 'start': return this.#start(i);
        case 'act': return this.#act(i, m.a);
        case 'auto': return this.#auto(m.seat);
        case 'lobby': return this.#lobby(i);
        case 'emote': return this.#emote(conn, i, m.i);
        case 'point': return this.#point(conn, i, m.cell);
      }
    } catch (e) {
      if (!e.userFacing) console.error(e);
      conn.send({ t: 'error', msg: e.userFacing ? e.message : 'Erreur inattendue.' });
    }
  }

  // --- Sièges -------------------------------------------------------------------
  join(conn, { name, token, soft }) {
    if (conn.seat) return;
    // Retour d'un joueur déjà assis. "soft" : jeton d'un autre onglet, valable si le siège est libre.
    const known = token && this.seats.find((s) => s.token === token);
    if (known && !(soft && known.conn)) {
      if (known.conn) { known.conn.seat = null; known.conn.kick(); }
      return this.#attach(known, conn);
    }
    if (this.game) {
      const seat = this.seats.find((s) => this.#vacant(s));
      if (!seat) fail('L’expédition est déjà partie. Une place se libère si un joueur s’absente.');
      seat.token = newToken(); seat.graves = []; seat.peace = []; seat.deep = false; seat.packs = {}; seat.name = ''; seat.name = this.#uniqueName(name);
      return this.#attach(seat, conn);
    }
    if (this.seats.length >= MAX_SEATS) {
      const i = this.seats.findIndex((s) => this.#vacant(s));
      if (i < 0) fail('Cette table est complète (4 joueurs).');
      this.#remove(this.seats[i]);
    }
    const seat = { token: newToken(), name: this.#uniqueName(name), want: null, locks: [], grudge: 0, graves: [], peace: [], deep: false, packs: {}, reach: 0, conn: null, since: 0, auto: false };
    this.seats.push(seat);
    for (const s of this.seats) s.locks = s.locks.slice(0, 1); // à plusieurs, un seul héros chacun
    this.#attach(seat, conn);
  }
  disconnect(conn) {
    const seat = conn.seat;
    conn.seat = null;
    if (!seat || seat.conn !== conn) return;
    seat.conn = null; seat.since = Date.now();
    this.#broadcast();
    setTimeout(() => { if (!seat.conn && this.seats.includes(seat)) this.#broadcast(); }, this.graceMs + 50).unref?.();
  }
  leave(conn) {
    const seat = conn.seat;
    if (!seat) return;
    conn.seat = null; seat.conn = null; seat.since = 0;
    if (!this.game) this.#remove(seat);
    this.#broadcast();
  }
  close() { clearTimeout(this.timer); clearTimeout(this.botTimer); for (const s of this.seats.slice(1)) s.conn?.send({ t: 'closed' }); }

  #remove(seat) {
    // Les duels désignent les sièges par leur rang : un départ annule le duel en cours.
    if (this.duel) { clearTimeout(this.timer); this.duel = null; }
    this.seats = this.seats.filter((s) => s !== seat);
  }
  #vacant(s) { return !s.conn && s !== this.seats[0] && Date.now() - s.since >= this.graceMs; }
  #uniqueName(name) {
    const root = cleanName(name);
    let out = root;
    for (let i = 2; this.seats.some((s) => s.name === out); i++) out = `${root.slice(0, 13)} ${i}`;
    return out;
  }
  #attach(seat, conn) {
    seat.conn = conn; conn.seat = seat; seat.auto = false;
    conn.send({ t: 'welcome', code: this.code, token: seat.token });
    this.#broadcast();
  }

  // --- Choix des héros --------------------------------------------------------------
  get alone() { return this.seats.length === 1; }
  #room(i) { return this.seats[i].locks.length < (this.alone ? 2 : 1); }
  #open(cls) {
    if (this.game) fail('L’expédition est déjà partie.');
    if (!HEROES[cls]) fail('Héros inconnu.');
  }
  #want(i, cls) { if (cls !== null) this.#open(cls); if (this.duel?.in.includes(i)) fail('Le duel d’abord.'); this.seats[i].want = cls; this.#broadcast(); }
  #free(i, cls) { if (this.game) return; const s = this.seats[i]; s.locks = s.locks.filter((c) => c !== cls); this.#broadcast(); }
  #lock(i, cls) {
    this.#open(cls);
    if (this.duel) fail('Un duel est en cours.');
    const s = this.seats[i];
    if (s.locks.includes(cls)) return;
    if (this.alone && !this.#room(i)) fail('Deux héros suffisent. Libère-en un d’abord.');
    // Un héros déjà pris se dispute, une seule fois par joueur : le duel perdu, on ne redemande pas.
    const by = this.seats.find((o) => o.locks.includes(cls));
    if (by && !by.conn) fail(`${HEROES[cls].name} part déjà avec ${by.name}, qui a perdu la connexion.`);
    if (by && s.lost?.includes(cls)) fail(`Tu as déjà perdu ${HEROES[cls].name} en duel.`);
    s.want = cls;
    const rivals = this.seats.flatMap((o, k) => (k !== i && o.conn && (o === by || (o.want === cls && !(by && o.lost?.includes(cls)))) ? [k] : []));
    if (!rivals.length) { this.#award(i, cls); return this.#broadcast(); }
    this.duel = { cls, all: [i, ...rivals], in: [i, ...rivals], picks: {}, round: 1, shown: null, winner: null };
    this.#deal();
  }
  #award(i, cls) { const s = this.seats[i]; for (const o of this.seats) { o.locks = o.locks.filter((c) => c !== cls); if (o.want === cls) o.want = null; } s.locks = this.alone ? [...s.locks, cls] : [cls]; s.want = null; }
  #deal() {
    const d = this.duel;
    Object.assign(d, { picks: {}, shown: null, left: this.duelMs });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { for (const k of d.in) d.picks[k] ??= SIGNS[Math.floor(rng() * 3)]; this.#show(); }, this.duelMs);
    this.#broadcast();
  }
  #sign(i, v) {
    const d = this.duel;
    if (!d || d.shown || !d.in.includes(i) || !SIGNS.includes(v) || d.picks[i]) return;
    d.picks[i] = v;
    if (d.in.every((k) => d.picks[k])) return this.#show();
    this.#broadcast();
  }
  #show() {
    const d = this.duel;
    clearTimeout(this.timer);
    d.shown = { ...d.picks };
    d.in = settleSigns(d.picks);
    if (d.in.length === 1) {
      [d.winner] = d.in;
      for (const k of d.all) if (k !== d.winner) { const o = this.seats[k]; o.grudge = Math.min(2, o.grudge + 1); o.want = null; o.lost = [...(o.lost ?? []), d.cls]; }
      this.#award(d.winner, d.cls);
    }
    this.timer = setTimeout(() => { if (d.winner !== null) { this.duel = null; this.#broadcast(); } else { d.round++; this.#deal(); } }, this.showMs);
    this.#broadcast();
  }
  /** Les morts d'un joueur, tels que son navigateur les garde. On ne croit que ce qui se vérifie. */
  #legacy(i, { graves, gloom, peace, deep }) {
    const s = this.seats[i], was = [s.graves?.length ?? 0, s.reach].join();
    s.reach = Number.isInteger(gloom) ? Math.max(0, Math.min(GLOOM.length, gloom)) : 0;
    const mine = (l) => (Array.isArray(l) ? l : []).slice(0, GRAVES).map(cleanGrave).filter(Boolean).map((g) => ({ ...g, player: s.name }));
    s.graves = mine(graves); s.peace = mine(peace); s.deep = deep === true;
    if (!this.game && [s.graves.length, s.reach].join() !== was) this.#broadcast(); else this.onChange(this);
  }
  /** Le palier le plus haut ouvert par un des joueurs présents vaut pour toute la table. */
  get reach() { return Math.max(0, ...this.seats.map((s) => s.reach ?? 0)); }
  get tier() { return Math.min(this.gloom, this.reach); }
  #gloom(i, v) {
    if (this.game) fail('L’expédition est déjà partie.');
    if (i !== 0) fail('L’hôte choisit les Ténèbres.');
    if (!Number.isInteger(v) || v < 0 || v > this.reach) fail('Ce palier n’est pas encore ouvert.');
    this.gloom = v; this.#broadcast();
  }
  #pack(i, cls, v) { this.#open(cls); (this.seats[i].packs ??= {})[cls] = !!v; this.#broadcast(); }
  #start(i) {
    if (this.game) fail('L’expédition est déjà partie.');
    if (i !== 0) fail('Seul l’hôte donne le départ.');
    if (this.duel) fail('Un duel est en cours.');
    for (const s of this.seats.filter((x) => !x.conn)) this.#remove(s);
    const party = this.seats.flatMap((s, seat) => s.locks.map((cls) => ({ seat, cls, grudge: s.grudge, player: s.name, pack: !!s.packs?.[cls] })));
    if (this.alone && party.length !== 2) fail('Seul, on part avec deux héros.');
    if (this.seats.some((s) => !s.locks.length)) fail('Chacun doit avoir verrouillé un héros.');
    this.game = createExpedition(party, Math.floor(rng() * 2 ** 31), choose(this.seats.map((s) => s.graves ?? []), rng), this.tier, this.#below());
    this.#broadcast([{ t: 'start' }]);
  }

  /** Un seul joueur a déjà éteint l'Allumeur : le trou est ouvert pour toute la table, et les morts de chacun attendent au fond. */
  #below() {
    if (!this.seats.some((s) => s.deep)) return { deep: false, kin: [] };
    const all = this.seats.flatMap((s) => [...(s.graves ?? []), ...(s.peace ?? []).map((g) => ({ ...g, rested: true }))]), seen = new Set();
    return { deep: true, kin: all.filter((g) => !seen.has(g.id) && seen.add(g.id)).sort(() => rng() - 0.5) };
  }

  // --- Partie -------------------------------------------------------------------------
  #act(i, a) {
    if (!this.game) fail('L’expédition n’est pas partie.');
    if (!a || typeof a !== 'object') return;
    const { state, events } = perform(this.game, i, a);
    this.game = state;
    this.#broadcast(events);
    this.#pump();
  }
  /** Un présent confie le héros d'un absent à l'automate, jusqu'à son retour. */
  #auto(k) {
    const s = this.seats[k];
    if (!this.game || !s) return;
    if (!this.#vacant(s)) fail('Ce joueur peut encore revenir.');
    s.auto = true;
    this.#broadcast(); this.#pump();
  }
  #pump() {
    clearTimeout(this.botTimer);
    if (!this.game || this.game.phase === 'end') return;
    const k = this.seats.findIndex((s, i) => s.auto && !s.conn && botMove(this.game, i));
    if (k < 0) return;
    this.botTimer = setTimeout(() => {
      const a = this.game && this.seats[k]?.auto && botMove(this.game, k);
      if (!a) return;
      const { state, events } = perform(this.game, k, a);
      this.game = state; this.#broadcast(events); this.#pump();
    }, this.botMs);
  }
  #lobby(i) {
    if (i !== 0) fail('Seul l’hôte peut relancer une expédition.');
    if (this.game?.phase !== 'end') fail('L’expédition n’est pas finie.');
    this.game = null;
    this.seats = this.seats.filter((s) => s.conn);
    for (const s of this.seats) Object.assign(s, { locks: [], want: null, grudge: 0, lost: [] });
    this.#broadcast();
  }
  #emote(conn, by, i) {
    if (!EMOTES[i] || Date.now() - (conn.lastEmote ?? 0) < 900) return;
    conn.lastEmote = Date.now();
    for (const s of this.seats) s.conn?.send({ t: 'emote', by, i });
  }
  #point(conn, by, cell) {
    if (!Number.isInteger(cell) || Date.now() - (conn.lastPoint ?? 0) < 250) return;
    conn.lastPoint = Date.now();
    for (const s of this.seats) s.conn?.send({ t: 'point', by, cell });
  }

  #broadcast(events = []) {
    this.onChange(this);
    const seats = this.seats.map((s, i) => ({ name: s.name, online: !!s.conn, vacant: this.#vacant(s), auto: s.auto, host: i === 0, want: s.want, locks: s.locks, grudge: s.grudge, lost: s.lost ?? [], packs: s.packs ?? {}, graves: s.graves?.length ?? 0 }));
    const d = this.duel;
    this.seats.forEach((s, me) => s.conn?.send({
      t: 'state', code: this.code, me, gloom: this.tier, reach: this.reach, seats, events, game: this.game && viewFor(this.game, me),
      duel: d && { cls: d.cls, all: d.all, in: d.in, round: d.round, shown: d.shown, winner: d.winner, chosen: Object.keys(d.picks).map(Number), mine: d.picks[me] ?? null, ms: this.duelMs },
    }));
  }
}
