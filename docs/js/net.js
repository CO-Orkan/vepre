// Réseau. L'hôte porte la Room ; les autres s'y connectent en direct par WebRTC.
// Le courtier public PeerJS ne sert qu'à la mise en relation à partir de l'ID.
import { Room } from './room.js';

const PREFIX = 'vepre-v2-';
const HOST_KEY = (code) => `vp2-host-${code}`;
const SEAT_KEY = (code) => `vp2-seat-${code}`;
const HOST_TTL = 30 * 24 * 3600_000; // une expédition se reprend un autre soir
export const savedGame = () => { const s = local.get('vp2-last'); const h = s && local.get(HOST_KEY(s.code)); return h?.room.game && h.room.game.phase !== 'end' && Date.now() - h.at < HOST_TTL ? { code: s.code, solo: h.solo, heroes: h.room.game.heroes.map((x) => x.name) } : null; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const store = (area) => ({
  get(k) { try { return JSON.parse(area().getItem(k)); } catch { return null; } },
  set(k, v) { try { area().setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  del(k) { try { area().removeItem(k); } catch { /* idem */ } },
});
export const local = store(() => localStorage);
const session = store(() => sessionStorage);

function openPeer(id) {
  return new Promise((resolve, reject) => {
    if (!window.Peer) return reject(Object.assign(new Error('peerjs absent'), { type: 'network' }));
    const peer = id ? new window.Peer(id) : new window.Peer();
    const timer = setTimeout(() => { peer.destroy(); reject(Object.assign(new Error('délai'), { type: 'network' })); }, 12_000);
    peer.once('open', () => { clearTimeout(timer); resolve(peer); });
    peer.once('error', (e) => { clearTimeout(timer); peer.destroy(); reject(e); });
  });
}

export class Net {
  constructor(onMessage) {
    this.onMessage = onMessage;
    this.epoch = 0; // incrémenté à chaque changement de table : rend caduques les tâches en cours
    addEventListener('pagehide', () => { if (this.link?.open) this.link.send({ t: 'bye' }); });
  }

  // --- Hôte -----------------------------------------------------------------

  /** Crée une table ouverte. Rejette si le courtier est injoignable. */
  async create(name) {
    const epoch = this.#reset();
    for (let i = 0; ; i++) {
      const room = this.#makeRoom();
      try {
        const peer = await openPeer(PREFIX + room.code);
        if (epoch !== this.epoch) return peer.destroy();
        return this.#host(room, peer, { name });
      } catch (e) {
        if (e.type !== 'unavailable-id' || i > 3) throw new Error('Le service de mise en relation ne répond pas. Vérifie ta connexion, ou joue en solo.');
      }
    }
  }

  /** Table privée, sans réseau : rien ne sort du navigateur. */
  solo(name) {
    this.#reset();
    this.#host(this.#makeRoom(), null, { name });
  }

  #makeRoom(saved) {
    return new Room({ saved, onChange: (r) => { if (this.room === r) this.#save(); } });
  }
  #save() { local.set(HOST_KEY(this.room.code), { at: Date.now(), solo: !this.peer, room: this.room.toJSON() }); local.set('vp2-last', { code: this.room.code }); }

  #host(room, peer, seat) {
    this.room = room;
    this.peer = peer;
    session.set('vp-hosting', room.code);
    this.self = { send: (m) => { const copy = structuredClone(m); queueMicrotask(() => this.onMessage(copy)); }, kick() {} };
    if (peer) this.#listen(peer, room);
    room.handle(this.self, { t: 'join', ...seat });
  }

  #listen(peer, room) {
    peer.on('connection', (link) => {
      let seen = Date.now();
      const conn = { send: (m) => { if (link.open) link.send(m); }, kick: () => { conn.send({ t: 'replaced' }); setTimeout(() => link.close(), 300); } };
      const drop = () => { clearInterval(beat); room.disconnect(conn); };
      const beat = setInterval(() => {
        if (Date.now() - seen > 16_000) { link.close(); drop(); } else conn.send({ t: 'ping' });
      }, 4000);
      link.on('data', (m) => {
        seen = Date.now();
        if (m?.t === 'bye') return drop();
        if (m?.t !== 'pong') room.handle(conn, m);
      });
      link.on('close', drop);
      link.on('error', drop);
    });
    // Le courtier peut couper : les joueurs déjà reliés restent, on se réinscrit pour les suivants.
    peer.on('disconnected', async () => {
      await wait(2000);
      if (this.peer === peer && !peer.destroyed) peer.reconnect();
    });
    peer.on('error', (e) => console.warn('peer', e.type));
  }

  // --- Invité ---------------------------------------------------------------

  /** Rejoint une table par son ID, ou la reprend si ce navigateur l'hébergeait. */
  async enter(code, name) {
    const epoch = this.#reset(true);
    const saved = local.get(HOST_KEY(code));
    if (saved && Date.now() - saved.at < HOST_TTL) {
      const seat = { token: saved.room.seats[0]?.token };
      if (saved.solo) return this.#host(this.#makeRoom(saved.room), null, seat);
      // Après un rechargement, le courtier met quelques secondes à libérer l'ID.
      const tries = session.get('vp-hosting') === code ? 8 : 1;
      for (let i = 0; i < tries; i++) {
        try {
          const peer = await openPeer(PREFIX + code);
          if (epoch !== this.epoch) return peer.destroy();
          return this.#host(this.#makeRoom(saved.room), peer, seat);
        } catch (e) {
          if (e.type !== 'unavailable-id') throw new Error('Le service de mise en relation ne répond pas. Réessaie dans un instant.');
          if (i < tries - 1) await wait(2000);
        }
        if (epoch !== this.epoch) return;
      }
    }
    await this.#connect(code, name, epoch);
  }

  async #connect(code, name, epoch) {
    this.peer?.destroy();
    let peer;
    try { peer = await openPeer(); } catch { throw new Error('Le service de mise en relation ne répond pas. Vérifie ta connexion.'); }
    if (epoch !== this.epoch) return peer.destroy();
    this.peer = peer;
    const link = peer.connect(PREFIX + code, { reliable: true });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Impossible de joindre l'hôte. Son réseau ou le tien bloque peut-être les connexions directes.")), 15_000);
      peer.on('error', (e) => {
        clearTimeout(timer);
        reject(new Error(e.type === 'peer-unavailable' ? "Aucune table ouverte ne porte ce code. L'hôte doit être en ligne." : "Impossible de joindre l'hôte."));
      });
      link.once('open', () => { clearTimeout(timer); resolve(); });
    }).catch((e) => { peer.destroy(); throw e; });
    if (epoch !== this.epoch) return peer.destroy();

    this.link = link;
    let seen = Date.now(), over = false;
    const lost = () => {
      if (over) return;
      over = true;
      clearInterval(watch);
      if (this.link === link) { this.link = null; this.#retry(code, name, epoch); }
    };
    const watch = setInterval(() => { if (Date.now() - seen > 16_000) { link.close(); lost(); } }, 4000);
    link.on('data', (m) => {
      seen = Date.now();
      if (m.t === 'ping') return link.send({ t: 'pong' });
      if (m.t === 'welcome') { session.set(SEAT_KEY(code), m.token); local.set(SEAT_KEY(code), m.token); }
      if (m.t === 'replaced' || m.t === 'closed') { over = true; clearInterval(watch); this.#reset(); }
      this.onMessage(m);
    });
    link.on('close', lost);
    const own = session.get(SEAT_KEY(code)), other = local.get(SEAT_KEY(code));
    link.send({ t: 'join', name, token: own ?? other, soft: !own });
  }

  async #retry(code, name, epoch) {
    this.onMessage({ t: 'offline' });
    for (let i = 0; i < 40 && epoch === this.epoch; i++) {
      try { await this.#connect(code, name, epoch); return; } catch { await wait(Math.min(8000, 1500 + i * 500)); }
    }
    if (epoch === this.epoch) { this.#reset(); this.onMessage({ t: 'closed' }); }
  }

  // --- Commun ---------------------------------------------------------------

  send(m) {
    if (this.room) this.room.handle(this.self, m);
    else if (this.link?.open) this.link.send(m);
  }

  /** Partie locale, sans ID à partager. */
  get solitary() { return !!this.room && !this.peer; }

  leave() {
    if (this.room) { this.room.close(); local.del(HOST_KEY(this.room.code)); }
    else if (this.link?.open) this.link.send({ t: 'leave' });
    const { peer } = this;
    this.peer = null;
    this.#reset();
    setTimeout(() => peer?.destroy(), 400); // laisse partir le dernier message
  }

  #reset(keepHosting = false) {
    if (!keepHosting) session.del('vp-hosting');
    this.peer?.destroy();
    this.peer = this.link = this.room = this.self = null;
    return ++this.epoch;
  }
}
