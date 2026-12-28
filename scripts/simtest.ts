// Headless games between computer players, for balance and for catching broken states.
// node scripts/simtest.ts [years=20] [games=4] [industry=all] [difficulty=2] [rivals=3] [funds=10e6]   (add `v` for yearly detail)
import { readFileSync } from 'node:fs';
import { DIFFICULTY, INDUSTRIES, money, pct, type IndustryId, type Spec } from '../src/sim/data.ts';
import { Sim, type Region } from '../src/sim/sim.ts';

const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const regions = JSON.parse(readFileSync(new URL('../public/data/regions.json', import.meta.url), 'utf8')) as Region[];
const years = +(arg.years ?? 20), games = +(arg.games ?? 4), level = +(arg.difficulty ?? 2), start = performance.now();
const wins: Record<string, number> = {}, ends: number[] = [];

for (const industry of (arg.industry ? [arg.industry] : Object.keys(INDUSTRIES)) as IndustryId[]) for (let g = 0; g < games; g++) {
  const spec = (['labor', 'marketing', 'research'] as Spec[])[g % 3];
  const sim = new Sim(regions, { industry, seats: [{ name: 'Bot', ceo: 'Bot', spec }], rivals: +(arg.rivals ?? 3), difficulty: level, funds: +(arg.funds ?? 10e6), seed: 100 + g });
  sim.me.ai = 2; // the player's seat plays like a normal rival
  for (let d = 0; d < years * 364 && !sim.s.over; d++) {
    sim.tick();
    for (const c of sim.s.cos) if (![c.cash, c.price, c.inventory, c.demand, c.yearRev, ...c.res].every(Number.isFinite) || c.inventory < -1e-6 || c.res.some(n => n < 0)) throw new Error(`broken state, day ${sim.day}: ${JSON.stringify({ ...c, known: 0, rev: 0, led: 0 })}`);
    if ('v' in arg && sim.day % 364 === 0 && (sim.year <= 6 || sim.year % 3 === 0)) console.log(`  y${sim.year - 1}`, sim.s.cos.map(c => `${c.spec.slice(0, 3)} ${pct(sim.share(c))} ${money(c.lastYear)}/y cash ${money(c.cash)} $${c.price} s${sim.sites(c.id).length} x${sim.execs(c.id).length} t${c.techs.length} k${c.known.filter(Boolean).length} led${c.led.filter(Boolean).length} ad${sim.camps(c.id).length} cap${pct(c.demand / Math.max(1, sim.output(c, true)))}`).join(' | '));
  }
  const back = new Sim(regions, JSON.parse(JSON.stringify(sim.s))); // a save must continue exactly the same
  if (!sim.s.over) { for (let d = 0; d < 60; d++) { sim.tick(); back.tick(); } if (JSON.stringify(sim.s) !== JSON.stringify(back.s)) throw new Error('a loaded game plays differently'); }
  const o = sim.s.over;
  if (o) ends.push(sim.year - 1);
  const w = o && o.winner >= 0 ? sim.s.cos[o.winner].spec : 'none'; wins[w] = (wins[w] ?? 0) + 1;
  console.log(`${industry} #${g}: ${o ? `year ${sim.year - 1}: ${o.why}` : `no winner after ${years} years`} [${sim.s.cos.map(c => `${c.spec} ${c.alive ? pct(sim.share(c)) : 'out'} ${money(c.lastYear)}/y t${c.techs.length}`).join(', ')}]`);
}
console.log(`${DIFFICULTY[level].name}: wins by specialty`, wins, `average end year ${(ends.reduce((a, b) => a + b, 0) / ends.length || 0).toFixed(1)}, ${((performance.now() - start) / 1000).toFixed(1)} s`);
