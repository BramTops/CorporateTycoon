// The meaning of a room's event list. Every browser goes through the same list, so all agree on seats, clock and commands.
import { INDUSTRIES, FUNDS, DIFFICULTY, SPECS, type IndustryId } from '../sim/data.ts';
import type { Command, Seat, Setup } from '../sim/sim.ts';

export const DAYS_PER_SEC = 2; // at speed 1 a year takes about 3 minutes
const ALONE_MS = 90_000; // without a sign of life from anybody the clock stops after this time
const MARGIN_MS = 2500; // a command counts from this long after it was sent, so it normally reaches everybody in time
const SPEEDS = [0, 1, 2, 4, 8], MAX_SEATS = 8;

export type Rules = Omit<Setup, 'seats' | 'seed'>;
export type Event = { type: 'open'; rules: Rules; seed: number; seat: Seat } | { type: 'set'; rules: Rules } | { type: 'join'; seat: Seat } | { type: 'quit' } | { type: 'start' } | { type: 'speed'; v: number }
  | { type: 'cmd'; id: string; c: Command } | { type: 'beat'; check?: [number, number] } | { type: 'away' };
export type Stamped = Event & { t: number; p: string };

const text = (v: unknown, n: number, or: string) => (typeof v === 'string' && v.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, n)) || or;
const cleanSeat = (s?: Partial<Seat>): Seat => ({ name: text(s?.name, 24, 'Company'), ceo: text(s?.ceo, 20, 'The CEO'), spec: s?.spec && Object.hasOwn(SPECS, s.spec) ? s.spec : 'labor' });
const cleanRules = (r?: Partial<Rules>): Rules => ({
  industry: r?.industry && Object.hasOwn(INDUSTRIES, r.industry) ? r.industry : ('aircraft' as IndustryId), rivals: Math.max(0, Math.min(7, Math.floor(Number(r?.rivals)) || 0)),
  difficulty: DIFFICULTY[r?.difficulty ?? -1] ? r!.difficulty! : 1, funds: FUNDS.includes(r?.funds ?? 0) ? r!.funds! : FUNDS[1],
});

export class Room {
  rules: Rules = cleanRules(); seed = 1;
  seats: { p: string; seat: Seat }[] = []; // the first one is the host
  started = false; speed = 0;
  readonly commands: { day: number; co: number; cmd: Command; id: string }[] = [];
  readonly checks = new Map<number, number>(); // day -> checksum of the first player who got there
  readonly quit = new Set<string>(); readonly away = new Set<string>(); readonly seen = new Map<string, number>();
  private day = 0; private at = 0; // the clock: day `day` at time `at`
  count = 0;

  get host() { return this.seats[0]?.p; }
  /** Companies besides the people, as many as fit. */
  get rivals() { return Math.min(this.rules.rivals, MAX_SEATS - this.seats.length); }
  setup(): Setup { return { ...this.rules, rivals: this.rivals, seats: this.seats.map(s => s.seat), seed: this.seed }; }
  company(p: string) { return this.seats.findIndex(s => s.p === p); }
  /** Day of the game, with fraction, at a time of the server. */
  dayAt(t: number) { return this.day + (this.stopped ? 0 : (Math.max(0, Math.min(t, this.at + ALONE_MS) - this.at) / 1000) * DAYS_PER_SEC * this.speed); }
  private get stopped() { return this.seats.every(s => this.away.has(s.p) || this.quit.has(s.p)); }

  add(e: Stamped) {
    this.count++;
    const t = Math.max(e.t, this.at), first = this.count === 1, co = this.company(e.p);
    this.day = this.dayAt(t); this.at = t;
    if (e.type === 'open') { if (first) { this.rules = cleanRules(e.rules); this.seed = Math.floor(Number(e.seed)) || 1; this.seats.push({ p: e.p, seat: cleanSeat(e.seat) }); } }
    else if (e.type === 'join') {
      if (!this.started) { const seat = cleanSeat(e.seat); if (co >= 0) this.seats[co].seat = seat; else if (this.seats.length < MAX_SEATS) this.seats.push({ p: e.p, seat }); }
      else if (this.quit.delete(e.p)) this.command(co, ['back'], '');
    }
    if (this.company(e.p) < 0) return; // visitors have no say
    this.seen.set(e.p, t);
    if (e.type === 'away') this.away.add(e.p); else this.away.delete(e.p);
    if (e.type === 'set' && !this.started && e.p === this.host) this.rules = cleanRules(e.rules);
    else if (e.type === 'start' && !this.started && e.p === this.host && this.seats.length + this.rivals > 1) { this.started = true; this.speed = 1; this.day = 0; }
    else if (e.type === 'speed' && this.started && SPEEDS.includes(e.v)) this.speed = e.v;
    else if (e.type === 'cmd' && this.started && Array.isArray(e.c)) this.command(co, e.c, String(e.id));
    else if (e.type === 'beat' && Array.isArray(e.check) && !this.checks.has(e.check[0])) this.checks.set(e.check[0], e.check[1]);
    else if (e.type === 'quit') { if (this.started) { if (!this.quit.has(e.p)) { this.command(co, ['leave'], ''); this.quit.add(e.p); } } else this.seats.splice(co, 1); }
  }
  private command(co: number, cmd: Command, id: string) {
    this.commands.push({ co, cmd, id, day: Math.max(this.commands.at(-1)?.day ?? 0, Math.floor(this.day + (MARGIN_MS / 1000) * DAYS_PER_SEC * this.speed) + 1) });
  }
}
