// The whole game without any rendering: plain-data state, player commands and the clock. Rivals use the same commands (ai.ts).
import { B, BUILDINGS, CAMPAIGNS, CARDS, CARD_IDS, DIFFICULTY, INDUSTRIES, KINDS, RIVALS, TIER_WORK, winShare, type BuildingKind, type CampaignKind, type IndustryId, type Spec, type Tech } from './data.ts';
import { think } from './ai.ts';
import { distance, exp, pow } from './math.ts';

export interface Region { id: string; name: string; wealth: number; pop: number; lat: number; lon: number; near: number[]; rings: [number, number][][] }

/** What differs between games in a region. */
export interface Land { desires: number[] /* 5, sums to 1 */; traits: number[] /* 5, -1..1 */; resource: number /* index of RESOURCES, -1 = none */; economy: number; size: number }
export interface Building { level: number /* 0 = not built; the sales building starts as level 1, a plain office */; staff: number; left: number /* weeks of construction */ }
export interface Site { id: number; co: number; region: number; opens: number /* weeks until it is ready */; morale: number; shock: number; b: Record<BuildingKind, Building> }
export interface Unit { id: number; co: number; at: number; from: number; leave: number; arrive: number /* days; arrive <= day: standing at `at` */; camp?: { kind: CampaignKind; focus: number /* attribute, or rival when negative */ } }
export interface Effect { kind: 'sweat' | 'cover' | 'strike' | 'tape' | 'picnic' | 'scandal' | 'supplier'; until: number /* week */ }
export interface Books { sales: number; making: number; research: number; marketing: number; upkeep: number; other: number }
export interface Company {
  id: number; name: string; ceo: string; spec: Spec; ai: number /* difficulty, -1 = a person */; alive: boolean;
  cash: number; price: number; inventory: number; techs: string[]; queue: string[]; progress: number;
  known: boolean[]; looking: { r: number; left: number; total: number }[]; making: { kind: CampaignKind; focus: number; left: number; total: number }[];
  hand: string[]; res: number[]; effects: Effect[]; yearRev: number; lastYear: number; bestYear: number; debt: number; gained: number;
  rev: number[]; demand: number; sold: number; made: number; books: Books; led: boolean[]; adviceWeek: number;
}
export interface News { id: number; day: number; text: string; icon: string; tone: 'good' | 'bad' | 'info'; region?: number; co?: number; to: number /* company that hears it, -1 = all */ }
export interface YearReport { year: number; revenue: number; share: number; centres: number[]; points: number[]; execs: number; card: string | null; shares: { co: number; share: number }[] }
export interface Sample { week: number; share: number[]; cash: number[]; revenue: number[] }
export interface State {
  v: 2; seed: number; rng: number; day: number; nextId: number; industry: IndustryId; lands: Land[]; cos: Company[]; sites: Site[]; units: Unit[];
  pull: number[][]; // [region][company] presence x appeal, refreshed every week and after every command that changes it
  want: number[][]; // [region][company] weekly units demanded
  bans: { r: number; co: number; until: number }[]; news: News[]; hist: Sample[]; reports: (YearReport | null)[] /* last year, per company; only for people */; over: { winner: number; why: string } | null;
}
export interface Seat { name: string; ceo: string; spec: Spec }
/** `seats`: the people, in the order of their companies. Rivals played by the computer come after them. */
export interface Setup { industry: IndustryId; seats: Seat[]; rivals: number; difficulty: number; funds: number; seed: number }

/** Everything a player can do, as plain data, so it can be sent to the other players. The letters check what comes from outside: n(umber), s(tring), l(ist of numbers). */
const COMMANDS = { investigate: 'n', hire: 'nsn', build: 'ns', newSite: 'n', setPrice: 'n', move: 'ln', research: 's', unqueue: 's', campaign: 'sn', endCampaign: 'n', discard: 'n', play: 'nn', leave: '', back: '' } as const;
type Arg<S extends string> = S extends `n${infer R}` ? [number, ...Arg<R>] : S extends `s${infer R}` ? [string, ...Arg<R>] : S extends `l${infer R}` ? [number[], ...Arg<R>] : [];
export type Command = { [K in keyof typeof COMMANDS]: [K, ...Arg<(typeof COMMANDS)[K]>] }[keyof typeof COMMANDS];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const books = (): Books => ({ sales: 0, making: 0, research: 0, marketing: 0, upkeep: 0, other: 0 });

export class Sim {
  readonly hops: number[][]; // distance in regions
  readonly avgWeight: number;
  readonly regions: Region[];
  s!: State;
  viewer = 0; // company of the person at this screen; not part of the game itself
  version = 0; // changes whenever the state does
  // Map feedback for the last completed trading week, outside the saved game.
  shareGains: { co: number; from: number; to: number }[] = [];

  constructor(regions: Region[], start: Setup | State) {
    this.regions = regions;
    this.hops = regions.map((_, i) => {
      const d = regions.map(() => 99), todo = [i];
      d[i] = 0;
      for (const a of todo) for (const b of regions[a].near) if (d[b] === 99) { d[b] = d[a] + 1; todo.push(b); }
      return d;
    });
    const weight = regions.map(r => pow(r.pop, 0.42) * (0.25 + r.wealth));
    this.avgWeight = weight.reduce((a, b) => a + b, 0) / weight.length;
    if ('v' in start) this.s = start; else { this.create(start, weight); this.market(); }
  }

  /** Seeded, so the same setup gives the same game. */
  rnd = () => { // mulberry32
    let t = (this.s.rng = (this.s.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  private pick<T>(list: T[]) { return list[Math.floor(this.rnd() * list.length)]; }

  private create(o: Setup, weight: number[]) {
    this.s = { v: 2, seed: o.seed, rng: o.seed | 0, day: 0, nextId: 1, industry: o.industry, lands: [], cos: [], sites: [], units: [], pull: [], want: [], bans: [], news: [], hist: [], reports: [], over: null };
    // Neighbours want similar things: every wish is a smooth field from a few random centres
    const centres = Array.from({ length: 11 }, () => ({ r: Math.floor(this.rnd() * this.regions.length), a: Math.floor(this.rnd() * 5) }));
    centres.push(...[0, 1, 2, 3, 4].map(a => ({ r: Math.floor(this.rnd() * this.regions.length), a })));
    this.s.lands = this.regions.map((r, i) => {
      const w = [0, 1, 2, 3, 4].map(() => 0.35 + this.rnd() * 0.5);
      for (const c of centres) w[c.a] += 2.2 * exp(-this.hops[i][c.r] / 1.6);
      const sum = w.reduce((a, b) => a + b, 0), t = () => (this.rnd() + this.rnd()) - 1;
      return { desires: w.map(x => x / sum), traits: [clamp(0.35 - r.wealth * 0.6 + t(), -1, 1), clamp(r.wealth - 0.55 + t() * 0.8, -1, 1), clamp(0.5 - r.wealth + t() * 0.7, -1, 1), t(), clamp(r.wealth - 0.5 + t() * 0.8, -1, 1)],
        resource: -1, economy: 0.85 + this.rnd() * 0.3, size: weight[i] / this.avgWeight };
    });
    // Resources: 6 of each kind, spread out
    const free = this.regions.map((_, i) => i);
    for (let k = 0; k < 30; k++) {
      const spots = Array.from({ length: 6 }, () => this.pick(free)), away = (i: number) => Math.min(9, ...this.s.lands.map((l, j) => (l.resource === k % 5 ? this.hops[i][j] : 9)));
      const best = spots.sort((a, b) => away(b) - away(a))[0];
      this.s.lands[best].resource = k % 5; free.splice(free.indexOf(best), 1);
    }
    const ind = INDUSTRIES[o.industry], homes: number[] = [];
    const names = [...RIVALS].map(r => ({ r, k: this.rnd() })).sort((a, b) => a.k - b.k).map(x => x.r);
    for (let c = 0; c < o.seats.length + o.rivals; c++) {
      const good = this.regions.map((_, i) => i).filter(i => this.s.lands[i].size > 0.75 && this.s.lands[i].size < 1.8 && this.regions[i].near.length >= 3);
      const home = good.map(i => ({ i, d: Math.min(6, ...homes.map(h => this.hops[i][h])) + this.rnd() * 1.5 })).sort((a, b) => b.d - a.d)[0].i;
      homes.push(home);
      const seat = o.seats[c] as Seat | undefined, who = seat ? { name: seat.name, ceo: seat.ceo } : names[c - o.seats.length];
      const co: Company = { id: c, ...who, spec: seat ? seat.spec : this.pick<Spec>(['labor', 'marketing', 'research']), ai: seat ? -1 : o.difficulty, alive: true,
        cash: o.funds, price: Math.round(ind.price * 1.15), inventory: 0, techs: [], queue: [], progress: 0, known: this.regions.map((_, i) => i === home), looking: [], making: [],
        hand: [], res: [0, 0, 0, 0, 0], effects: [], yearRev: 0, lastYear: 0, bestYear: 0, debt: 0, gained: 0, rev: this.regions.map(() => 0), demand: 0, sold: 0, made: 0, books: books(), led: this.regions.map(() => false), adviceWeek: 0 };
      this.s.cos.push(co);
      for (let k = 0; k < B.startCards; k++) this.deal(co);
      const site = this.addSite(c, home, 0);
      site.b.factory.level = 1;
      this.s.units.push({ id: this.s.nextId++, co: c, at: home, from: home, leave: 0, arrive: 0 });
    }
  }

  // ---------- queries ----------

  get industry() { return INDUSTRIES[this.s.industry]; }
  get me() { return this.s.cos[this.viewer]; }
  get report() { return this.s.reports[this.viewer] ?? null; }
  get news() { return this.s.news.filter(n => n.to === -1 || n.to === this.viewer); }
  get day() { return this.s.day; }
  get week() { return Math.floor(this.s.day / 7); }
  get year() { return Math.floor(this.s.day / 364) + 1; }
  /** Companies run by a person. */
  get people() { return this.s.cos.filter(c => c.ai < 0); }
  get alive() { return this.s.cos.filter(c => c.alive); }
  edge(co: Company) { return co.ai < 0 ? 1 : DIFFICULTY[co.ai].edge; }
  has(co: Company, k: Effect['kind']) { return co.effects.some(e => e.kind === k && e.until > this.week); }
  sites(co: number) { return this.s.sites.filter(x => x.co === co); }
  execs(co: number) { return this.s.units.filter(u => u.co === co && !u.camp); }
  camps(co: number) { return this.s.units.filter(u => u.co === co && u.camp); }
  moving(u: Unit) { return u.arrive > this.s.day; }
  tech(id: string): Tech { return this.industry.techs.find(t => t.id === id)!; }

  level(b: Building, k: BuildingKind) { return b.level ? BUILDINGS[k].levels[b.level - 1] : null; }
  maxStaff(site: Site, k: BuildingKind) { return this.level(site.b[k], k)?.staff ?? 0; }

  attrs(co: Company): number[] {
    const a = [1, 1, 1, 1, 1];
    for (const id of co.techs) for (const [k, v] of Object.entries(this.tech(id).attr ?? {})) a[+k] += v!;
    return a.map(v => Math.max(0.3, v));
  }
  /** Cost of materials and time to build one. */
  unit(co: Company) {
    let cost = this.industry.material, hours = this.industry.hours;
    for (const id of co.techs) { const t = this.tech(id); cost *= 1 + (t.cost ?? 0); hours *= 1 + (t.hours ?? 0); }
    if (this.has(co, 'supplier')) cost *= 0.8;
    return { cost, hours };
  }
  /** How well the staff of one kind works at a site. */
  efficiency(site: Site, k: 'factory' | 'lab' | 'marketing') {
    const co = this.s.cos[site.co], t = this.s.lands[site.region].traits, l = this.level(site.b[k], k);
    if (!l) return 0;
    const [spec, trait] = k === 'factory' ? ['labor', t[0]] as const : k === 'lab' ? ['research', t[1]] as const : ['marketing', t[4]] as const;
    return l.prod! * (1 + (this.level(site.b.training, 'training')?.value ?? 0)) * (1 + 0.2 * trait) * (0.6 + 0.6 * site.morale) * (co.spec === spec ? B.specialty : 1) * this.edge(co);
  }
  /** Units per week with this staff, or with full staff. */
  output(co: Company, full = false) {
    if (this.has(co, 'strike')) return 0;
    const { hours } = this.unit(co);
    return this.sites(co.id).reduce((n, x) => n + ((full ? this.maxStaff(x, 'factory') : x.b.factory.staff) * B.hoursPerWeek * this.efficiency(x, 'factory')) / hours, 0);
  }
  /** Engineering points: work done per week. */
  ePoints(co: Company) { return this.sites(co.id).reduce((n, x) => n + x.b.lab.staff * this.efficiency(x, 'lab'), 0) * (this.has(co, 'tape') ? 0.5 : 1); }
  /** Marketing points: total, and what is not tied up in campaigns. */
  mPoints(co: Company) {
    const total = this.sites(co.id).reduce((n, x) => n + x.b.marketing.staff * this.efficiency(x, 'marketing'), 0);
    const used = [...this.camps(co.id).map(u => u.camp!.kind), ...co.making.map(m => m.kind)].reduce((n, k) => n + CAMPAIGNS[k].points, 0);
    return { total, used, free: total - used };
  }
  salary(site: Site) {
    const r = this.regions[site.region], co = this.s.cos[site.co];
    return B.salary * (0.65 + 0.6 * r.wealth) * (1 - 0.15 * this.s.lands[site.region].traits[2]) * (1 - (this.level(site.b.store, 'store')?.value ?? 0)) * (this.has(co, 'sweat') ? 0.5 : 1);
  }
  staff(site: Site) { return site.b.factory.staff + site.b.lab.staff + site.b.marketing.staff; }
  upkeep(site: Site) { return KINDS.reduce((n, k) => n + (this.level(site.b[k], k)?.upkeep ?? 0) / 52, 0); }

  /** Share of the shops in a region that carry the product. `without`: leave out this unit; `plus`: imagine an executive there. */
  presence(co: Company, r: number, without = -1, plus = -1) {
    if (!co.known[r] || this.banned(co.id, r)) return 0;
    let miss = 1;
    for (const u of this.s.units) if (u.co === co.id && !u.camp && u.id !== without && !this.moving(u)) miss *= 1 - (B.execReach[this.hops[u.at][r]] ?? 0);
    if (plus >= 0) miss *= 1 - (B.execReach[this.hops[plus][r]] ?? 0);
    for (const x of this.s.sites) if (x.co === co.id && !x.opens) { const d = this.hops[x.region][r]; if (d <= x.b.sales.level - 1) miss *= 1 - B.officeReach[d]; }
    return 1 - miss;
  }
  banned(co: number, r: number) { return this.s.bans.some(b => b.r === r && b.co !== co && b.until > this.week); }

  /** Qualities as people in a region see them: the product, the campaigns and the gossip. */
  image(co: Company, r: number) {
    const a = this.attrs(co), boost = [0, 0, 0, 0, 0];
    let smear = this.has(co, 'scandal') ? 0.25 : 0;
    for (const u of this.s.units) {
      if (!u.camp || this.moving(u)) continue;
      const d = this.hops[u.at][r]; if (d > 1) continue;
      const c = CAMPAIGNS[u.camp.kind], e = c.effect * (d && this.s.cos[u.co].spec !== 'marketing' ? B.campaignSpill : 1);
      if (c.negative) { if (u.camp.focus === co.id) smear = 1 - (1 - smear) * (1 - e); }
      else if (u.co === co.id) boost[u.camp.focus] += e;
    }
    const cover = (this.has(co, 'cover') ? 1.2 : 1) * (co.spec === 'marketing' ? B.brand : 1);
    return a.map((v, k) => v * (1 + boost[k]) * cover * (1 - smear));
  }
  expected() { return 1 + B.expectation * (this.s.day / 364); }
  /** Weekly units a region would buy if everybody wanted one and every shop had it. */
  potential(r: number) {
    const l = this.s.lands[r];
    return ((B.regionRevenue * 2) / this.industry.price) * l.size * l.economy * (1 + (B.growth * this.s.day) / 364);
  }
  listPrice(r: number) { return this.industry.price * (0.72 + 0.56 * this.regions[r].wealth); }
  /** How attractive the offer is in a region, 1 = an ordinary product at the usual price. */
  appeal(co: Company, r: number, price = co.price, image = this.image(co, r)) {
    const l = this.s.lands[r], v = image.reduce((n, a, k) => n + a * l.desires[k], 0) / this.expected();
    return pow(v, B.qualityPower) * pow(price / this.listPrice(r), -B.pricePower) * this.bonus(co, r) * (0.5 + 0.5 * this.edge(co));
  }
  bonus(co: Company, r: number) {
    let n = 1;
    for (const x of this.regions[r].near) if (co.led[x]) n += B.adjacency;
    if (this.s.sites.some(x => x.co === co.id && !x.opens && this.hops[x.region][r] <= 1)) n += B.siteBonus;
    return n;
  }

  get pull() { return this.s.pull; }
  get want() { return this.s.want; }

  /** Demand in all regions, with the current prices. */
  market() {
    this.s.pull = this.regions.map((_, r) => this.s.cos.map(c => { const p = c.alive ? this.presence(c, r) : 0; return p ? p * this.appeal(c, r) : 0; }));
    this.s.want = this.pull.map((row, r) => { const sum = 1 + row.reduce((a, b) => a + b, 0), all = this.potential(r); return row.map(p => (all * p) / sum); });
    for (const c of this.s.cos) c.demand = this.want.reduce((n, row) => n + row[c.id], 0);
    this.version++;
  }
  /** Weekly demand for a company at another price, everything else unchanged. */
  demandAt(co: Company, price: number) {
    const f = pow(price / co.price, -B.pricePower);
    return this.pull.reduce((n, row, r) => { if (!row[co.id]) return n; const mine = row[co.id] * f; return n + (this.potential(r) * mine) / (1 + mine + row.reduce((a, b, k) => (k === co.id ? a : a + b), 0)); }, 0);
  }

  leader(r: number): number {
    let best = -1, most = 1;
    for (const c of this.s.cos) if (c.alive && c.rev[r] > most) { most = c.rev[r]; best = c.id; }
    return best;
  }
  /** Share of everything sold: this calendar year, or the past 52 weeks. */
  share(co: Company, year = false) {
    const of = (c: Company) => (year ? c.yearRev : c.rev.reduce((a, b) => a + b, 0)), all = this.s.cos.reduce((n, c) => n + (c.alive ? of(c) : 0), 0);
    return all ? of(co) / all : 0;
  }
  regionShare(co: Company, r: number) { const all = this.s.cos.reduce((n, c) => n + (c.alive ? c.rev[r] : 0), 0); return all ? co.rev[r] / all : 0; }

  lookCost(co: Company, r: number) {
    const d = Math.min(...this.sites(co.id).map(x => this.hops[x.region][r]));
    return { cost: B.investigate * d, weeks: Math.min(10, 2 + d) };
  }
  siteCost(co: Company) { return B.siteCost * pow(B.siteGrowth, this.sites(co.id).length - 1); }
  techState(co: Company, id: string): 'done' | 'queued' | 'open' | 'locked' {
    const t = this.tech(id);
    if (co.techs.includes(id)) return 'done';
    if (co.queue.includes(id)) return 'queued';
    return !t.needs || t.needs.every(n => co.techs.includes(n) || co.queue.includes(n)) ? 'open' : 'locked';
  }
  techWeeks(co: Company, id: string) { const e = this.ePoints(co); return e ? TIER_WORK[this.tech(id).tier] / e : Infinity; }
  nextExec(co: Company) { return B.execRevenue * pow(B.execGrowth, co.gained); }
  canAfford(co: Company, card: string) { return CARDS[card].cost.every((n, k) => co.res[k] >= n) && co.cash >= (CARDS[card].money ?? 0); }

  // ---------- commands: return what is wrong as text, or nothing ----------

  /** Runs a command that may come from another computer. Nonsense is refused, in the same way everywhere. */
  run(c: number, cmd: Command): string | undefined {
    const [what, ...args] = cmd, sig = Object.hasOwn(COMMANDS, what) ? COMMANDS[what] : undefined, ok = (k: string, a: unknown): boolean => (k === 'n' ? Number.isFinite(a) : k === 's' ? typeof a === 'string' : Array.isArray(a) && a.every(Number.isFinite));
    if (sig === undefined || args.length !== sig.length || !args.every((a, i) => ok(sig[i], a))) return 'Unknown command';
    if (!this.s.cos[c]?.alive || this.s.over) return 'Your company is gone';
    try { return (this[what] as (c: number, ...a: unknown[]) => string | undefined).call(this, c, ...args); } catch { return 'That is not possible'; }
  }
  /** The computer takes over the company of a person who leaves. */
  leave(c: number): string | undefined { this.s.cos[c].ai = 2; this.version++; return undefined; }
  back(c: number): string | undefined { this.s.cos[c].ai = -1; this.version++; return undefined; }

  private pay(co: Company, cost: number): string | undefined { if (co.cash < cost) return 'Not enough cash'; co.cash -= cost; this.version++; }

  investigate(c: number, r: number): string | undefined {
    const co = this.s.cos[c];
    if (!this.regions[r]) return 'No such region';
    if (co.known[r] || co.looking.some(l => l.r === r)) return 'Already investigated';
    if (co.looking.length >= B.maxInvestigations) return `No more than ${B.maxInvestigations} investigations at a time`;
    const { cost, weeks } = this.lookCost(co, r), no = this.pay(co, cost);
    if (no) return no;
    co.looking.push({ r, left: weeks, total: weeks });
  }
  hire(c: number, siteId: number, k: 'factory' | 'lab' | 'marketing', n: number): string | undefined {
    const x = this.s.sites.find(y => y.id === siteId && y.co === c);
    if (!x) return 'No such site';
    x.b[k].staff = Math.round(clamp(n, 0, this.maxStaff(x, k)));
    this.version++;
  }
  build(c: number, siteId: number, k: BuildingKind): string | undefined {
    const co = this.s.cos[c], x = this.s.sites.find(y => y.id === siteId && y.co === c), next = x && BUILDINGS[k].levels[x.b[k].level];
    if (!x || !next) return 'Nothing left to build here';
    if (x.opens) return 'The site is not ready yet';
    if (x.b[k].left) return 'Already under construction';
    const no = this.pay(co, next.cost);
    if (no) return no;
    x.b[k].left = next.weeks;
  }
  newSite(c: number, r: number): string | undefined {
    const co = this.s.cos[c];
    if (!co.known[r]) return 'Investigate this region first';
    if (this.s.sites.some(x => x.co === c && x.region === r)) return 'You already have a site here';
    const no = this.pay(co, this.siteCost(co));
    if (no) return no;
    this.addSite(c, r, B.siteWeeks);
  }
  private addSite(co: number, region: number, opens: number) {
    const b = Object.fromEntries(KINDS.map(k => [k, { level: k === 'sales' ? 1 : 0, staff: 0, left: 0 }])) as Site['b'];
    const x: Site = { id: this.s.nextId++, co, region, opens, morale: 0.7, shock: 0, b };
    this.s.sites.push(x); return x;
  }
  setPrice(c: number, price: number): string | undefined {
    if (!(price >= 1 && price < 1e9)) return 'Enter a price';
    this.s.cos[c].price = Math.round(price); this.market();
  }
  move(c: number, ids: number[], to: number): string | undefined {
    if (!this.s.cos[c].known[to]) return 'Investigate this region first';
    for (const u of this.s.units) if (ids.includes(u.id) && u.co === c && !this.moving(u) && u.at !== to) {
      Object.assign(u, { from: u.at, at: to, leave: this.s.day, arrive: this.s.day + B.execDays + this.km(u.at, to) / B.kmPerDay });
    }
    this.version++;
  }
  km(a: number, b: number) { return distance(this.regions[a], this.regions[b]); }
  research(c: number, id: string): string | undefined {
    const co = this.s.cos[c], st = this.techState(co, id);
    if (st === 'done' || st === 'queued') return 'Already developed or planned';
    if (st === 'locked') return 'Needs another technology first';
    if (co.queue.length >= B.maxQueue) return 'The queue is full';
    co.queue.push(id); this.version++;
  }
  /** Also drops queued projects that needed it. */
  unqueue(c: number, id: string): string | undefined {
    const co = this.s.cos[c];
    if (co.queue[0] === id) co.progress = 0;
    co.queue = co.queue.filter(t => t !== id);
    co.queue = co.queue.filter((t, i) => (this.tech(t).needs ?? []).every(n => co.techs.includes(n) || co.queue.slice(0, i).includes(n)));
    this.version++; return undefined;
  }
  marketingLevel(co: Company) { return Math.max(0, ...this.sites(co.id).map(x => x.b.marketing.level)); }
  campaign(c: number, kind: CampaignKind, focus: number): string | undefined {
    const co = this.s.cos[c], t = CAMPAIGNS[kind];
    if (t.negative ? focus === c || !this.s.cos[focus]?.alive : !this.industry.attrs[focus]) return 'Choose what the campaign is about';
    if (this.marketingLevel(co) < t.level) return `Needs a ${BUILDINGS.marketing.levels[t.level - 1].name}`;
    if (co.making.length >= B.maxCampaigns) return `No more than ${B.maxCampaigns} campaigns in preparation`;
    if (this.mPoints(co).free < t.points) return 'Not enough free marketers';
    const no = this.pay(co, t.cost);
    if (no) return no;
    co.making.push({ kind, focus, left: t.weeks, total: t.weeks });
  }
  endCampaign(c: number, id: number): string | undefined {
    this.s.units = this.s.units.filter(u => !(u.id === id && u.co === c && u.camp)); this.version++; return undefined;
  }
  discard(c: number, i: number): string | undefined { if (!this.s.cos[c].hand[i]) return 'No such card'; this.s.cos[c].hand.splice(i, 1); this.version++; return undefined; }
  private deal(co: Company): string | null {
    if (co.hand.length >= B.maxCards) return null;
    const id = this.pick(CARD_IDS.filter(x => !co.hand.includes(x))); co.hand.push(id); return id;
  }

  /** `target`: a rival or a region, depending on the card. */
  play(c: number, i: number, target = -1): string | undefined {
    const co = this.s.cos[c], id = co.hand[i], card = CARDS[id];
    if (!card) return 'No such card';
    if (!this.canAfford(co, id)) return 'You lack the resources for this card';
    const foe = card.target === 'rival' ? this.s.cos[target] : undefined;
    if (card.target === 'rival' && (!foe?.alive || foe === co)) return 'Choose a rival';
    if (card.target === 'region' && !(target >= 0 && co.known[target])) return 'Choose a region you investigated';
    const last = (kind: Effect['kind'], who: Company, weeks: number) => who.effects.push({ kind, until: this.week + weeks });
    switch (id) {
      case 'grant': co.cash += 2e6 + 0.06 * co.rev.reduce((a, b) => a + b, 0); break;
      case 'breakthrough': if (!co.queue.length) return 'You are not developing anything'; co.progress = 1e9; this.develop(co); break;
      case 'survey': {
        const left = this.regions.map((_, r) => r).filter(r => !co.known[r]).sort((a, b) => this.lookCost(co, a).cost - this.lookCost(co, b).cost).slice(0, 8);
        if (!left.length) return 'You already know every region';
        for (const r of left) co.known[r] = true;
        co.looking = co.looking.filter(l => !co.known[l.r]); break;
      }
      case 'trend': {
        const a = this.attrs(co), best = a.indexOf(Math.max(...a));
        for (const r of [target, ...this.regions[target].near]) { const d = this.s.lands[r].desires, w = d.map((v, k) => v * 0.65 + (k === best ? 0.35 : 0)); this.s.lands[r].desires = w; }
        break;
      }
      case 'fire': {
        const x = this.sites(foe!.id).filter(y => y.b.factory.level > 1).sort((a, b) => b.b.factory.level - a.b.factory.level)[0];
        if (!x) return 'This rival only has garages';
        x.b.factory.level--; x.b.factory.staff = Math.min(x.b.factory.staff, this.maxStaff(x, 'factory')); break;
      }
      case 'sweat': last('sweat', co, 52); break;
      case 'cover': last('cover', co, 52); break;
      case 'supplier': last('supplier', co, 52); break;
      case 'picnic': last('picnic', co, 26); break;
      case 'strike': last('strike', foe!, 10); break;
      case 'tape': last('tape', foe!, 52); break;
      case 'scandal': last('scandal', foe!, 20); break;
      case 'audit': foe!.cash -= Math.max(0, foe!.cash * 0.15); break;
      case 'poach': {
        const u = this.pick(this.execs(foe!.id));
        if (!u || this.execs(foe!.id).length < 2) return 'Nobody there wants to leave';
        const home = this.sites(c)[0].region; Object.assign(u, { co: c, at: home, from: home, arrive: 0 }); break;
      }
      case 'recruit': this.addExec(co); break;
      case 'espionage': {
        const loot = foe!.techs.filter(t => !co.techs.includes(t) && (this.tech(t).needs ?? []).every(n => co.techs.includes(n))).sort((a, b) => this.tech(b).tier - this.tech(a).tier)[0];
        if (!loot) return 'They have nothing you can use';
        if (co.queue[0] === loot) co.progress = 0;
        co.queue = co.queue.filter(t => t !== loot); co.techs.push(loot);
        this.tell(c, `Your spy brought home ${this.tech(loot).name}`, 'flask', 'good'); break;
      }
      case 'embargo': this.s.bans.push({ r: target, co: c, until: this.week + 26 }); break;
      case 'buyout': {
        const l = this.leader(target);
        if (l < 0 || l === c) return 'There is no rival leading this region';
        co.rev[target] += this.s.cos[l].rev[target]; this.s.cos[l].rev[target] *= 0.1; break; // the new customers count as past sales, which is what makes a leader
      }
    }
    CARDS[id].cost.forEach((n, k) => (co.res[k] -= n));
    co.cash -= card.money ?? 0;
    co.hand.splice(i, 1);
    for (const o of this.people) if (o !== co && (!foe || foe === o)) this.tell(o.id, `${co.name} played ${card.name}${foe ? ' against you' : card.target === 'region' ? ` in ${this.regions[target].name}` : ''}`, 'card', foe ? 'bad' : 'info', card.target === 'region' ? target : undefined, c);
    this.market();
  }
  private addExec(co: Company) { const home = this.sites(co.id)[0].region; this.s.units.push({ id: this.s.nextId++, co: co.id, at: home, from: home, leave: 0, arrive: 0 }); }

  // ---------- clock ----------

  /** News for one company, or for everybody (-1). */
  tell(to: number, text: string, icon: string, tone: News['tone'] = 'info', region?: number, co?: number) {
    if (to >= 0 && this.s.cos[to].ai >= 0) return;
    this.s.news.push({ id: this.s.nextId++, day: this.s.day, text, icon, tone, region, co, to });
    if (this.s.news.length > 160) this.s.news.shift();
  }

  /** One day. */
  tick() {
    if (this.s.over) return;
    this.s.day++;
    if (this.s.day % 7 === 0) this.tickWeek();
    // Rivals think on different days of the week
    for (const c of this.s.cos) if (c.ai >= 0 && c.alive && (this.s.day + c.id) % 7 === 0) think(this, c);
    if (this.s.day % 364 === 0) this.yearEnd();
    this.version++;
  }

  private tickWeek() {
    const s = this.s;
    for (const x of s.sites) {
      if (x.opens && !--x.opens) this.tell(x.co, `Your site in ${this.regions[x.region].name} is ready`, 'site', 'good', x.region);
      for (const k of KINDS) if (x.b[k].left && !--x.b[k].left) {
        x.b[k].level++;
        this.tell(x.co, `${this.level(x.b[k], k)!.name} finished in ${this.regions[x.region].name}`, 'site', 'good', x.region);
      }
    }
    for (const c of this.alive) {
      for (const l of c.looking) if (!--l.left) { c.known[l.r] = true; this.tell(c.id, `${this.regions[l.r].name} has been investigated`, 'search', 'good', l.r); }
      c.looking = c.looking.filter(l => l.left > 0);
      for (const m of c.making) if (!--m.left) {
        const home = this.sites(c.id).sort((a, b) => b.b.marketing.level - a.b.marketing.level)[0].region;
        s.units.push({ id: s.nextId++, co: c.id, at: home, from: home, leave: 0, arrive: 0, camp: { kind: m.kind, focus: m.focus } });
        this.tell(c.id, `${CAMPAIGNS[m.kind].name} is ready. Send it to a region`, 'marketing', 'good', home);
      }
      c.making = c.making.filter(m => m.left > 0);
      c.effects = c.effects.filter(e => e.until > this.week);
      // Fewer marketers than the campaigns need: the last one ends
      while (this.mPoints(c).free < -1 && this.camps(c.id).length) { const u = this.camps(c.id).at(-1)!; this.endCampaign(c.id, u.id); this.tell(c.id, `${CAMPAIGNS[u.camp!.kind].name} ended: too few marketers`, 'marketing', 'bad', u.at); }
      this.develop(c);
    }
    s.bans = s.bans.filter(b => b.until > this.week);
    // Campaigns against a company that is gone
    s.units = s.units.filter(u => s.cos[u.co].alive && !(u.camp && CAMPAIGNS[u.camp.kind].negative && !s.cos[u.camp.focus].alive));

    this.market();
    const before = this.alive.map(c => this.regions.map((_, r) => this.regionShare(c, r)));
    for (const c of this.alive) this.trade(c);
    this.shareGains = [];
    this.alive.forEach((c, i) => {
      const sources = new Set(this.s.units.filter(u => u.co === c.id && !u.camp && !this.moving(u)).map(u => u.at));
      for (const x of this.sites(c.id)) if (!x.opens && x.b.sales.level >= 2) sources.add(x.region);
      for (const from of sources) for (const to of this.regions[from].near) {
        if (this.regionShare(c, to) > before[i][to] + 1e-9) this.shareGains.push({ co: c.id, from, to });
      }
    });
    for (const c of s.cos) c.led = this.regions.map((_, r) => this.leader(r) === c.id);
    this.morale();
    if (this.week % 4 === 0) {
      s.hist.push({ week: this.week, share: s.cos.map(c => (c.alive ? this.share(c) : 0)), cash: s.cos.map(c => c.cash), revenue: s.cos.map(c => c.books.sales) });
      if (s.hist.length > 700) s.hist = s.hist.filter((_, i) => i % 2 === 0); // very long games: half the detail
    }
    for (const l of s.lands) l.economy = clamp(l.economy + (this.rnd() - 0.5) * 0.02 + (1 - l.economy) * 0.01, 0.6, 1.4);
  }

  private develop(c: Company) {
    if (!c.queue.length) { c.progress = 0; return; }
    c.progress += this.ePoints(c);
    const t = this.tech(c.queue[0]), work = TIER_WORK[t.tier];
    if (c.progress < work) return;
    c.progress = c.progress > 1e8 ? 0 : c.progress - work;
    c.techs.push(t.id); c.queue.shift();
    this.tell(c.id, `${t.name} developed${c.queue.length ? '' : '. The research queue is empty'}`, 'flask', 'good');
  }

  /** A week of building, selling and paying. */
  private trade(c: Company) {
    const { cost } = this.unit(c), sites = this.sites(c.id), old = c.rev;
    c.made = this.output(c);
    const stock = c.inventory + c.made, sold = Math.min(stock, c.demand), fill = c.demand ? sold / c.demand : 0;
    c.inventory = stock - sold; c.sold = sold;
    c.rev = old.map((v, r) => v * (51 / 52) + this.want[r][c.id] * fill * c.price); // running 52-week total without keeping 52 numbers
    const pay = (k: 'factory' | 'lab' | 'marketing') => sites.reduce((n, x) => n + x.b[k].staff * this.salary(x), 0);
    c.books = { sales: sold * c.price, making: c.made * cost + pay('factory'), research: pay('lab'), marketing: pay('marketing'), upkeep: sites.reduce((n, x) => n + this.upkeep(x), 0), other: c.inventory * cost * B.carrying };
    const b = c.books;
    c.cash += b.sales - b.making - b.research - b.marketing - b.upkeep - b.other;
    c.yearRev += b.sales;
    c.debt = c.cash < 0 ? c.debt + 1 : 0;
    if (c.debt === 1) this.tell(c.id, `You are in debt. Get above zero within ${B.bankruptWeeks} weeks or go bankrupt`, 'dollar', 'bad');
    if (c.debt >= B.bankruptWeeks) this.bankrupt(c);
  }

  private bankrupt(c: Company) {
    c.alive = false;
    this.s.sites = this.s.sites.filter(x => x.co !== c.id); this.s.units = this.s.units.filter(u => u.co !== c.id);
    c.rev = c.rev.map(() => 0); c.led = c.led.map(() => false);
    this.tell(-1, `${c.name} went bankrupt`, 'dollar', 'good', undefined, c.id);
    if (!this.people.some(p => p.alive)) this.s.over = { winner: -1, why: 'The computer has the market to itself.' };
    else if (this.alive.length === 1) this.s.over = { winner: this.alive[0].id, why: 'All competitors are gone.' };
  }

  private morale() {
    for (const x of this.s.sites) {
      const c = this.s.cos[x.co], lead = this.leader(x.region), lost = lead >= 0 && lead !== x.co;
      if (lost && !x.shock) { x.shock = 1; this.tell(x.co, `Morale drops: you lost the lead in ${this.regions[x.region].name}`, 'smile', 'bad', x.region); }
      if (!lost) x.shock = 0;
      const aim = this.has(c, 'picnic') ? 1 : clamp(0.55 + (this.level(x.b.recreation, 'recreation')?.value ?? 0) + 0.1 * this.s.lands[x.region].traits[3] - (lost ? 0.25 : 0) - (this.has(c, 'sweat') ? 0.1 : 0), 0.05, 1);
      x.morale += (aim - x.morale) * 0.12;
    }
  }

  private yearEnd() {
    const s = this.s, year = s.day / 364;
    const shares = this.alive.map(c => ({ co: c.id, share: this.share(c, true) })).sort((a, b) => b.share - a.share);
    for (const c of this.alive) {
      const centres = [0, 0, 0, 0, 0];
      this.regions.forEach((_, r) => { const k = s.lands[r].resource; if (k >= 0 && c.led[r]) { centres[k]++; c.res[k]++; } });
      const card = this.deal(c);
      let execs = 0;
      while (execs < 2 && c.yearRev >= this.nextExec(c)) { this.addExec(c); c.gained++; execs++; }
      if (c.ai < 0) s.reports[c.id] = { year, revenue: c.yearRev, share: this.share(c, true), centres, points: [...c.res], execs, card, shares };
      c.lastYear = c.yearRev; c.bestYear = Math.max(c.bestYear, c.yearRev);
    }
    const top = shares[0];
    if (year >= B.winFromYear && top.share >= winShare(this.alive.length)) s.over = { winner: top.co, why: `${s.cos[top.co].name} sold ${Math.round(top.share * 100)}% of everything in year ${year}.` };
    for (const c of s.cos) c.yearRev = 0;
  }
}
