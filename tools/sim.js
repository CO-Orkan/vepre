// Simule des expéditions entières jouées par l'automate. Usage : node tools/sim.js [parties] [héros] [distrait] [surface] [etage=2] [equipe=aldric+seraphine] [morts=prendre|veiller|reveiller] [paquetages] [tenebres=0..10] [graine=0]
// « morts » : un Précédent par étage, traité toujours de la même façon. « paquetages » : tout le monde part avec son second deck.
// « surface » : remonte dès l'étage 1 au lieu de descendre.
import { createExpedition, perform } from '../docs/js/expedition.js';
import { botMove } from '../docs/js/bot.js';
import { findable } from '../docs/js/cards.js';
import { HEROES, starter } from '../docs/js/content.js';

const N = Number(process.argv[2]) || 40, from = Number(process.argv.find((a) => a.startsWith('graine='))?.slice(7)) || 0, only = Number(process.argv[3]) || 0, careless = process.argv.includes('distrait'), shallow = process.argv.includes('surface'), floor = shallow ? 1 : Number(process.argv.find((a) => a.startsWith('etage='))?.slice(6)) || 3, cls = Object.keys(HEROES), gloom = Number(process.argv.find((a) => a.startsWith('tenebres='))?.slice(9)) || 0, rite = process.argv.find((a) => a.startsWith('morts='))?.slice(6), pack = process.argv.includes('paquetages');
const chosen = process.argv.find((a) => a.startsWith('equipe='))?.slice(7).split('+');
const combos = (k, l = cls) => (k === 0 ? [[]] : l.flatMap((c, i) => combos(k - 1, l.slice(i + 1)).map((r) => [c, ...r])));
const pct = (a, b) => `${Math.round((100 * a) / (b || 1))} %`;
for (const n of chosen ? [chosen.length] : only ? [only] : [2, 3, 4]) {
  const teams = chosen ? [chosen] : combos(n), sum = { won: 0, light: 0, falls: 0, deaths: 0, schemes: 0, spent: 0, rooms: 0, gold: 0 }, per = {}, fights = {}, lostAt = {}, by = Object.fromEntries(cls.map((c) => [c, [0, 0]]));
  const t0 = performance.now(), reach = { two: 0 };
  for (let g = 0; g < N; g++) {
    const team = [...teams[g % teams.length]], turn = g % n; team.unshift(...team.splice(turn)); // chacun porte la lanterne à son tour
    let S = createExpedition(team.map((c, i) => ({ seat: i, cls: c, pack })), 1000 * n + g + from, rite ? [0, 1].map((k) => { const c = cls[(g * 3 + k * 5) % 8]; return { id: `s${k}`, cls: c, name: HEROES[c].name, player: 'Sim', deck: [...starter(c), ...findable(c).filter((x) => x.cls).slice(0, 2).map((x) => x.id)] }; }) : [], gloom), guard = 0, rounds = 0, kind = null, hp0 = 0;
    while (S.phase !== 'end') {
      if (++guard > 6000) throw new Error(`partie bloquée : graine ${1000 * n + g + from}, phase ${S.phase}`);
      let moved = false;
      for (let seat = 0; seat < n && !moved; seat++) {
        let a = botMove(S, seat, careless);
        if (!a) continue;
        if (rite && S.phase === 'grave') a = { ...a, v: rite };
        if (S.phase === 'climb') { if (S.step.down && S.depth === 1) reach.two++; if (S.depth === 2 && S.step.down) reach.three = (reach.three ?? 0) + 1; a = { t: S.step.down && S.depth < floor ? 'descend' : 'climb' }; }
        const was = S.combat;
        S = perform(S, seat, a).state; moved = true;
        if (!was && S.combat) { kind = `${S.combat.kind}${S.depth}`; hp0 = S.heroes.reduce((s, h) => s + h.hp, 0); }
        if (S.combat) rounds = S.combat.round;
        if (was && !S.combat) { const f = (fights[kind] ??= { n: 0, r: 0, loss: 0 }); f.n++; f.r += rounds; f.loss += (hp0 - S.heroes.reduce((s, h) => s + h.hp, 0)) / n; if (S.ended && !S.ended.won) lostAt[kind] = (lostAt[kind] ?? 0) + 1; }
      }
      if (!moved) throw new Error(`personne ne peut jouer : graine ${1000 * n + g + from}, phase ${S.phase}`);
    }
    const w = S.ended.won;
    sum.won += w; sum.gold += S.ended.treasure; sum.light += S.light; sum.falls += S.stats.falls; sum.deaths += S.stats.deaths.length; sum.schemes += S.stats.schemes; sum.spent += S.stats.spent; sum.rooms += S.stats.rooms;
    const key = [...team].sort().join('+'); (per[key] ??= [0, 0])[0] += w; per[key][1]++;
    for (const c of team) { by[c][0] += w; by[c][1]++; }
  }
  const avg = (k) => (sum[k] / N).toFixed(1);
  console.log(`\n${n} héros${careless ? ' distraits' : ''} · ${N} expéditions · ${((performance.now() - t0) / N / 1000).toFixed(2)} s chacune`);
  console.log(`  étage 1 franchi ${pct(reach.two, N)}, étage 2 ${pct(reach.three ?? 0, N)} · victoires ${pct(sum.won, N)} · salles ${avg('rooms')} · braises dépensées ${avg('spent')}, restantes ${avg('light')} · Desseins ${avg('schemes')} · chutes ${avg('falls')} · morts ${avg('deaths')} · vestiges ${avg('gold')}`);
  for (const [k, f] of Object.entries(fights)) console.log(`  ${k.padEnd(8)} ${String(f.n).padStart(4)} combats · ${(f.r / f.n).toFixed(1)} manches · ${(f.loss / f.n).toFixed(1)} vie perdue par héros · défaites ${lostAt[k] ?? 0}`);
  console.log('  par héros :', cls.map((c) => `${c} ${pct(...by[c])}`).join(' · '));
const rank = Object.entries(per).filter(([, [, b]]) => b >= 8).sort((x, y) => y[1][0] / y[1][1] - x[1][0] / x[1][1]), show = (l) => l.map(([k, [a, b]]) => `${k} ${pct(a, b)}`).join(' · ');
  if (rank.length > 6) console.log(`  meilleures équipes : ${show(rank.slice(0, 3))}\n  pires équipes : ${show(rank.slice(-3))}`);
}
