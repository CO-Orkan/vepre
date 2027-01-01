// Les pages du Registre. Reçoit les petits outils d'affichage de main.js ; ne touche ni au réseau ni au jeu.
import { card } from './cards.js';
import { HEROES, PACKS, starter } from './content.js';
import { FEATS, FEAT_GAIN, GRAVES, PACK_COST } from './registry.js';

export const TABS = { runs: 'Expéditions', graves: 'Précédents', feats: 'Exploits', packs: 'Paquetages' };
export const nth = (n) => (n === 1 ? '1re' : `${n}e`);
export const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Où, par quoi, et sur quelle carte une vie s'est arrêtée. */
export const epitaph = (g, esc) => `<dl class="epitaph">${[['Où', g.where], ['Cause', g.by], ['Dernière carte', g.last && card(g.last).name]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v[0].toUpperCase() + v.slice(1))}</dd></div>`).join('')}</dl>`;

export function ledger(reg, tab, { esc, pic, icon, deckHtml, first }, { draft = '', asked = null } = {}) {
  const runs = () => (reg.runs.length ? `<ol class="runs">${reg.runs.map((r, i) => `<li class="${r.won ? 'won' : 'lost'}"><header><b>${nth(reg.count - i)}</b><span>${r.won ? `Remontée depuis l’étage ${r.depth}` : `Perdue à l’étage ${r.depth}`}</span><time>${r.at ? DATE.format(r.at) : ''}</time></header>
      <div class="crewed">${r.team.map((h) => `<figure class="${h.me ? 'me' : ''}">${pic(`h-${h.cls}`)}<figcaption>${esc(first(h.name))}${h.player ? `<small>${esc(h.player)}</small>` : ''}</figcaption></figure>`).join('')}<p>${[plural(r.treasure, 'vestige'), plural(r.rooms, 'salle'), plural(r.kills, 'ennemi')].join(' · ')}</p></div>
      ${r.dead.map((g) => `<div class="stayed"><p>En bas : <b>${esc(g.name)}</b></p>${epitaph(g, esc)}</div>`).join('')}</li>`).join('')}</ol>` : '<p>Aucune expédition pour l’instant. La première page est réglée, et quelqu’un a déjà tracé les colonnes.</p>');
  const graves = () => `<p>Tes ${GRAVES} derniers morts restent ici. À chaque départ, un ou deux Précédents, pris dans les Registres des joueurs présents, attendent en bas. Avec 4 braises ou plus, vous trouvez le corps et vous choisissez quoi en faire. En dessous, c’est un Revenant qui vous trouve, avec ton ancien deck.</p>
    ${reg.graves.length ? `<ul class="tombs">${reg.graves.map((g) => `<li>${pic(`f-${g.cls}`, 'shade')}<div><h3>${esc(g.name)}</h3><p>Étage ${g.depth}${g.at ? `, le ${DATE.format(g.at)}` : ''}</p>${epitaph(g, esc)}<p class="fate">${[g.kills ? `${plural(g.kills, 'groupe')} vaincu${g.kills > 1 ? 's' : ''}` : '', g.robbed ? `sac fouillé ${g.robbed} fois` : ''].filter(Boolean).join(' · ')}</p><button class="quiet" data-tomb="${esc(g.id)}">Son dernier deck <small>${g.deck.length} cartes</small></button></div></li>`).join('')}</ul>` : '<p>Tu n’as encore laissé personne en bas.</p>'}`;
  const feats = () => `<p>Chaque exploit rapporte ${FEAT_GAIN} vestiges, une seule fois. ${reg.feats.length} sur ${Object.keys(FEATS).length}.</p><ul class="feats">${Object.entries(FEATS).map(([k, f]) => { const on = reg.feats.includes(k); return `<li class="${on ? 'on' : ''}">${icon(on ? 'candle' : 'unknown')}<div><b>${f.name}</b><span>${f.text}${k === 'huit' && !on ? ` ${reg.home.length} sur 8.` : ''}</span></div></li>`; }).join('')}</ul>`;
  const packs = () => `<p>Un paquetage est un second deck de départ. Il change la façon de jouer un héros, sans le rendre plus fort. Chacun coûte ${PACK_COST} vestiges, et se choisit ensuite avant de descendre. Tu as <b>${plural(reg.vestiges, 'vestige')}</b>.</p>
    <ul class="packs">${Object.entries(PACKS).map(([cls, p]) => { const on = reg.packs.includes(cls); return `<li class="${on ? 'on' : ''}">${pic(`h-${cls}`)}<div><h3>${p.name}</h3><p><small>${esc(first(HEROES[cls].name))}</small></p><p>${esc(p.text)}</p><div class="row"><button class="quiet" data-pack-see="${cls}">Voir les cartes</button>${on ? '<span class="got">Ouvert</span>' : `<button ${reg.vestiges >= PACK_COST ? 'class="main"' : 'disabled'} data-pack-buy="${cls}">Ouvrir <small>${PACK_COST}</small></button>`}</div></div></li>`; }).join('')}</ul>`;
  const keep = `<details class="move" ${draft || asked ? 'open' : ''}><summary>Le garder ailleurs</summary><p>Ton Registre vit dans ce navigateur. Copie son code pour le retrouver sur un autre appareil, ou après un nettoyage.</p><div class="row"><button data-do="regCopy">Copier le code</button></div><label>Code à reprendre<textarea id="regcode" rows="2" spellcheck="false" autocomplete="off">${esc(draft)}</textarea></label>
    ${asked ? `<p class="warn">Ce code contient ${plural(asked.count, 'expédition')} et ${plural(asked.vestiges, 'vestige')}. Il remplacera le Registre de ce navigateur, qui en contient ${asked.was}.</p><div class="row"><button class="main" data-do="regReplace">Remplacer</button><button data-do="regCancel">Annuler</button></div>` : '<div class="row"><button data-do="regRead">Reprendre ce code</button></div>'}</details>`;
  return `<div class="ledger"><header class="ledger-head"><h2>Le Registre</h2><span>${plural(reg.vestiges, 'vestige')}</span></header><nav class="tabs" role="tablist">${Object.entries(TABS).map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join('')}</nav><section>${{ runs, graves, feats, packs }[tab]()}</section>${tab === 'runs' ? keep : ''}</div>`;
}
/** Une page à part : un deck, avec de quoi revenir. */
export const spread = (title, text, cards, back, { deckHtml, esc }) => `<button class="quiet" data-tab="${back}">Retour au Registre</button><h2>${esc(title)}</h2><p>${esc(text)}</p>${deckHtml([...new Set(cards)])}`;
export const packCards = (cls) => starter(cls, true);
