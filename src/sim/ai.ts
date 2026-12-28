// The computer rivals. They only use the commands a player has.
import { B, BUILDINGS, CAMPAIGNS, CARDS, DIFFICULTY, TIER_WORK, type BuildingKind, type CampaignKind } from './data.ts';
import { pow } from './math.ts';
import type { Company, Sim } from './sim.ts';

const top = <T>(list: T[], score: (t: T) => number): T | undefined => {
  let best: T | undefined, most = -Infinity;
  for (const t of list) { const v = score(t); if (v > most) { most = v; best = t; } }
  return best;
};

/** One weekly decision round. Weaker rivals skip many of them. */
export function think(sim: Sim, c: Company) {
  const wit = DIFFICULTY[Math.max(0, c.ai)].wit, id = c.id, week = sim.week, sites = sim.sites(id);
  workers(sim, c); // everybody keeps the factory running
  if (sim.rnd() > wit) return;
  if (week % 3 === id % 3) price(sim, c);

  const b = c.books, weekly = b.sales - b.making - b.research - b.marketing - b.upkeep - b.other;
  const costs = b.making + b.research + b.marketing + b.upkeep, reserve = Math.max(200_000, costs * 6), spare = c.cash - reserve;
  const regions = sim.regions.map((_, r) => r);

  // Explore the most valuable region close by, as long as there are regions the executives do not cover yet
  if (c.looking.length < 2 && spare > 150_000 && c.known.filter(Boolean).length < 6 + sim.execs(id).length * 9) {
    const r = top(regions.filter(r => !c.known[r] && !c.looking.some(l => l.r === r) && sim.regions[r].near.some(n => c.known[n])), r => sim.s.lands[r].size * (sim.s.lands[r].resource >= 0 ? 1.4 : 1) / sim.lookCost(c, r).cost ** 0.5);
    if (r !== undefined) sim.investigate(id, r);
  }

  // Staff: as many engineers and marketers as the sales can carry
  const gross = Math.max(0, b.sales - b.making - b.upkeep);
  for (const [k, part] of [['lab', c.spec === 'research' ? 0.4 : 0.3], ['marketing', c.spec === 'marketing' ? 0.28 : 0.15]] as const) {
    let money = Math.max(gross * part, c.cash > reserve * 4 ? c.cash / 150 : 0);
    for (const x of sites) { const n = Math.min(sim.maxStaff(x, k), Math.floor(money / sim.salary(x))); if (Math.abs(n - x.b[k].staff) > 3 || n === 0) sim.hire(id, x.id, k, n); money -= n * sim.salary(x); }
  }

  build(sim, c, spare, weekly);
  while (c.queue.length < 2) { const t = nextTech(sim, c); if (!t || sim.research(id, t)) break; }
  executives(sim, c);
  marketing(sim, c, spare);
  cards(sim, c);
}

function workers(sim: Sim, c: Company) {
  const full = sim.output(c, true), sites = sim.sites(c.id);
  if (!full) return;
  const goal = Math.max(0, c.demand * 1.05 - (c.inventory - c.demand * 2) / 6), part = Math.min(1, goal / full);
  for (const x of sites) sim.hire(c.id, x.id, 'factory', Math.ceil(sim.maxStaff(x, 'factory') * part));
}

/** Price with the best profit, given what the factories can make. Large companies undercut to win customers. */
function price(sim: Sim, c: Company) {
  const { cost, hours } = sim.unit(c), labour = (hours / B.hoursPerWeek) * B.salary * 0.8, most = sim.output(c, true) + c.inventory / 10;
  const best = top([0.86, 0.93, 0.97, 1, 1.03, 1.08, 1.16], f => {
    const p = c.price * f, n = Math.min(sim.demandAt(c, p), most);
    return p < cost * 1.12 ? -1e12 : n * (p - cost - labour) + n * p * 0.12;
  })!;
  if (best !== 1) sim.setPrice(c.id, c.price * best);
}

function build(sim: Sim, c: Company, spare: number, weekly: number) {
  const id = c.id, sites = sim.sites(id).filter(x => !x.opens);
  if (sites.some(x => Object.values(x.b).filter(b => b.left).length > 1)) return;
  const busy = c.demand / Math.max(1, sim.output(c, true)), wants: { score: number; cost: number; go(): unknown }[] = [];
  const weight: Record<BuildingKind, number> = { factory: busy > 0.85 ? 6 * busy : 0, lab: c.spec === 'research' ? 5 : 3.6, marketing: c.spec === 'marketing' ? 3.4 : 2.4, sales: 3.4, recreation: 1.4, training: 1.2, store: 1, intel: 0 };
  for (const x of sites) for (const k of Object.keys(weight) as BuildingKind[]) {
    const next = BUILDINGS[k].levels[x.b[k].level], cur = x.b[k];
    if (!next || cur.left || (cur.level && next.staff && cur.staff < 0.8 * sim.maxStaff(x, k))) continue; // fill it first
    if ((k === 'recreation' || k === 'training' || k === 'store') && sim.staff(x) < 90 * (cur.level + 1)) continue;
    wants.push({ score: weight[k] / (1 + cur.level * 0.35) / (1 + next.cost / 4e7), cost: next.cost, go: () => sim.build(id, x.id, k) });
  }
  if (sites.length < 5 && sim.sites(id).length === sites.length) {
    const near = (r: number) => Math.min(...sites.map(x => sim.hops[x.region][r]));
    const r = top(sim.regions.map((_, r) => r).filter(r => c.known[r] && near(r) >= 2), r => sim.s.lands[r].traits.reduce((a, b) => a + b, 0) + near(r) * 0.4 + sim.s.lands[r].size);
    if (r !== undefined) wants.push({ score: 2.6 / Math.sqrt(sites.length) * Math.min(1.5, busy + 0.4), cost: sim.siteCost(c) * 1.6, go: () => sim.newSite(id, r) });
  }
  const best = top(wants.filter(w => w.score > 0), w => w.score);
  // Saves up for what it wants most, unless that would take years
  if (best && spare >= best.cost) best.go();
  else if (best && best.cost - spare > Math.max(1, weekly) * 60) { const small = top(wants.filter(w => w.score > 0 && w.cost < spare * 0.5), w => w.score); small?.go(); }
}

function nextTech(sim: Sim, c: Company) {
  // What the regions that matter want, weighted by what they buy
  const wish = [0, 0, 0, 0, 0];
  sim.regions.forEach((_, r) => { if (c.known[r]) sim.s.lands[r].desires.forEach((d, k) => (wish[k] += d * sim.s.lands[r].size)); });
  const sum = wish.reduce((a, b) => a + b, 0);
  return top(sim.industry.techs.filter(t => sim.techState(c, t.id) === 'open'), t => {
    const quality = Object.entries(t.attr ?? {}).reduce((n, [k, v]) => n + (wish[+k] / sum) * v!, 0), later = sim.industry.techs.some(o => o.needs?.includes(t.id)) ? 0.04 : 0;
    return (quality * 1.3 + later - (t.cost ?? 0) * 0.9 - (t.hours ?? 0) * 0.35) / pow(TIER_WORK[t.tier], 0.6) * (0.85 + sim.rnd() * 0.3);
  })?.id;
}

function executives(sim: Sim, c: Company) {
  const free = sim.execs(c.id).filter(u => !sim.moving(u));
  if (!free.length) return;
  const u = free[sim.week % free.length];
  const value = (at: number) => [at, ...sim.regions.map((_, r) => r).filter(r => r !== at && sim.hops[at][r] <= 2)].reduce((n, r) => {
    if (!c.known[r]) return n;
    const now = sim.presence(c, r, u.id), rivals = sim.pull[r].reduce((a, b, k) => (k === c.id ? a : a + b), 0);
    return n + (1 - now) * (B.execReach[sim.hops[at][r]] ?? 0) * sim.potential(r) / (1 + rivals * 0.5) * (sim.s.lands[r].resource >= 0 ? 1.25 : 1);
  }, 0);
  const here = value(u.at), best = top(sim.regions.map((_, r) => r).filter(r => c.known[r]), value)!;
  if (best !== u.at && value(best) > here * 1.2) sim.move(c.id, [u.id], best);
}

function marketing(sim: Sim, c: Company, spare: number) {
  const foe = top(sim.alive.filter(x => x !== c), x => sim.share(x))!, level = sim.marketingLevel(c), points = sim.mPoints(c).free;
  const mine = sim.regions.map((_, r) => r).filter(r => sim.want[r][c.id] > 0);
  if (level && !c.making.length && foe) {
    const angry = sim.share(foe) > 0.35 && sim.rnd() < 0.5;
    const kind = top((Object.keys(CAMPAIGNS) as CampaignKind[]).filter(k => { const t = CAMPAIGNS[k]; return t.level <= level && t.points <= points && t.cost < spare * 0.3 && t.negative === angry; }), k => CAMPAIGNS[k].effect);
    if (kind) {
      const attrs = sim.attrs(c), wish = [0, 1, 2, 3, 4].map(k => attrs[k] * mine.reduce((n, r) => n + sim.want[r][c.id] * sim.s.lands[r].desires[k], 0));
      sim.campaign(c.id, kind, angry ? foe.id : wish.indexOf(Math.max(...wish)));
    }
  }
  // Fresh campaigns wait at the site: send each to the best region without one of the same kind
  for (const u of sim.camps(c.id)) if (!sim.moving(u) && u.leave === 0) {
    const t = CAMPAIGNS[u.camp!.kind], taken = sim.camps(c.id).filter(o => o !== u && o.leave > 0).map(o => o.at);
    const r = top(mine.filter(r => !taken.includes(r)), r => t.negative ? sim.want[r][u.camp!.focus] * Math.min(1, sim.pull[r][c.id]) : sim.s.lands[r].desires[u.camp!.focus] * sim.potential(r) * sim.presence(c, r));
    if (r !== undefined && r !== u.at) sim.move(c.id, [u.id], r); else u.leave = 1; // stays where it is
  }
}

function cards(sim: Sim, c: Company) {
  if (sim.rnd() > 0.15) return; // not the moment the points are in
  const foes = sim.alive.filter(x => x !== c), foe = top(foes, x => sim.share(x) + sim.rnd() * 0.15);
  if (!foe) return;
  for (let i = 0; i < c.hand.length; i++) {
    const id = c.hand[i], card = CARDS[id];
    if (!sim.canAfford(c, id)) continue;
    const r = card.target !== 'region' ? undefined : top(sim.regions.map((_, r) => r).filter(r => c.known[r] && (id !== 'buyout' || (sim.leader(r) >= 0 && sim.leader(r) !== c.id))), r => sim.pull[r].reduce((a, b, k) => (k === c.id ? a : a + b), 0) * sim.potential(r));
    if (!sim.play(c.id, i, card.target === 'rival' ? foe.id : r)) return;
  }
  if (c.hand.length >= B.maxCards) sim.discard(c.id, 0);
}
