// One player's side of a room. `fixed` is the game up to the last day that is certain. `sim`, what you see, runs ahead of it to the
// present and already contains your own commands. When something unexpected arrives, `sim` is made again from `fixed`.
import { Sim, type Command, type Region, type State } from '../sim/sim.ts';
import { Room, type Event, type Stamped } from './room.ts';

const POLL_MS = 2000, HIDDEN_MS = 15_000, SEND_MS = 300, BEAT_MS = 45_000, CHECK_DAYS = 91;
const checksum = (s: State) => { let h = 2166136261; const t = JSON.stringify(s); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
export type Post = (body: object) => Promise<{ status: number; data: { error?: string; code?: string; you: string; now: number; events: Stamped[] } }>;
const post: Post = async body => { const r = await fetch('/api/room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, data: await r.json() }; };

export class Online {
  room = new Room();
  sim: Sim | null = null;
  you = '';
  error = ''; // why the room does not work at all
  offline = false; // the last call failed; it keeps trying
  drift = false; // this browser calculates differently from the others
  private fixed: Sim | null = null;
  private next = 0; private nextSeen = 0; // first command not yet in `fixed` and `sim`
  private outbox: Event[] = []; private sending: Event[] = [];
  private checks = new Map<number, number>(); private lastCheck: [number, number] | null = null;
  private offset = 0; private beat = 0; private busy = false; private again = false; private timer: ReturnType<typeof setTimeout> | undefined; private closed = false;

  private regions: Region[]; readonly code: string; private key: string; private onChange: () => void; private call: Post; private clock: () => number;
  constructor(regions: Region[], code: string, key: string, onChange: () => void, call: Post = post, clock = () => Date.now()) { this.regions = regions; this.code = code; this.key = key; this.onChange = onChange; this.call = call; this.clock = clock; }
  static async create(regions: Region[], key: string, open: Event, onChange: () => void, call: Post = post) {
    const { data } = await call({ key, events: [open] });
    if (!data.code) throw new Error(data.error ?? 'The room could not be made');
    return new Online(regions, data.code, key, onChange, call);
  }
  /** Something of yours is still on its way. */
  get pending() { return this.outbox.length + this.sending.length > 0; }
  get company() { return this.room.company(this.you); }
  /** The present, in days with fraction. */
  get day() { return this.room.dayAt(this.clock() + this.offset); }

  send(e: Event) {
    // Only the last position of a slider matters
    const last = this.outbox.at(-1), same = last && last.type === e.type && (e.type === 'set' || e.type === 'join' || e.type === 'speed' || (e.type === 'cmd' && last.type === 'cmd' && ((e.c[0] === 'hire' && last.c[0] === 'hire' && e.c[1] === last.c[1] && e.c[2] === last.c[2]) || (e.c[0] === 'setPrice' && last.c[0] === 'setPrice'))));
    if (same) this.outbox.pop();
    this.outbox.push(e); this.plan(SEND_MS);
  }
  /** Runs a command at once on what you see, and sends it to the others. */
  command(c: Command): string | undefined {
    if (!this.sim) return 'The game has not started';
    const wrong = this.sim.run(this.company, c);
    if (!wrong) this.send({ type: 'cmd', id: Math.random().toString(36).slice(2, 10), c });
    return wrong;
  }
  private plan(ms: number) { if (this.closed) return; clearTimeout(this.timer); this.timer = setTimeout(() => void this.sync(), ms); }

  async sync(): Promise<void> {
    if (this.closed) return;
    if (this.busy) { this.again = true; return; }
    this.busy = true;
    const sent = this.clock(), seated = this.company >= 0;
    if (seated && sent - this.beat > BEAT_MS) { this.outbox.push({ type: 'beat', ...(this.lastCheck && { check: this.lastCheck }) }); this.beat = sent; }
    this.sending = this.outbox.splice(0, 40);
    try {
      const { status, data } = await this.call({ code: this.code, key: this.key, since: this.room.count, events: this.sending });
      if (status >= 500) throw new Error(data.error);
      if (data.error) { this.error = data.error; this.closed = true; }
      else {
        const got = this.clock();
        this.offset = data.now - (sent + got) / 2; this.you = data.you; this.sending = []; this.offline = false;
        this.receive(data.events, data.now);
      }
    } catch { this.outbox = [...this.sending, ...this.outbox]; this.sending = []; this.offline = true; } // a command that did arrive has the same id and is dropped by `mine`
    this.busy = false;
    this.onChange();
    this.plan(this.again || this.outbox.length ? SEND_MS : typeof document !== 'undefined' && document.hidden ? HIDDEN_MS : POLL_MS);
    this.again = false;
  }

  private receive(events: Stamped[], now: number) {
    const before = this.room.commands.length;
    for (const e of events) this.room.add(e);
    if (!this.room.started) return;
    if (!this.fixed) this.restart();
    const certain = Math.floor(this.room.dayAt(now)), fresh = this.room.commands.slice(before);
    if (fresh.some(c => c.day < this.fixed!.day)) this.restart(); // arrived too late: play the whole list again
    const applied = this.next;
    this.forward(certain);
    // Own commands were already visible, but on another day than the official one
    if (fresh.length || this.room.commands.slice(applied, this.next).some(c => c.co === this.company)) this.rebuild();
    for (const [day, sum] of this.checks) { const other = this.room.checks.get(day); if (other !== undefined && other !== sum && !this.drift) { this.drift = true; console.warn('Out of step on day', day); } }
  }
  private restart() { this.fixed = new Sim(this.regions, this.room.setup()); this.next = 0; this.checks.clear(); }
  private forward(day: number) {
    const f = this.fixed!, list = this.room.commands;
    for (;;) {
      while (this.next < list.length && list[this.next].day <= f.day) { const c = list[this.next++]; if (!this.repeated(this.next - 1)) f.run(c.co, c.cmd); }
      if (f.day >= day || f.s.over) break;
      if (f.day % CHECK_DAYS === 0 && f.day && !this.checks.has(f.day)) { this.lastCheck = [f.day, checksum(f.s)]; this.checks.set(...this.lastCheck); }
      f.tick();
    }
  }
  /** Sent twice because the first answer got lost. */
  private repeated(i: number) { const { id, co } = this.room.commands[i]; return !!id && this.room.commands.findIndex(c => c.id === id && c.co === co) < i; }
  private rebuild() {
    const me = this.company, old = this.sim?.day ?? 0, list = this.room.commands, known = new Set(list.map(c => c.id));
    this.sim ??= new Sim(this.regions, this.fixed!.s);
    this.sim.viewer = Math.max(0, me);
    this.sim.s = structuredClone(this.fixed!.s); this.nextSeen = this.next;
    this.sim.shareGains = this.fixed!.shareGains;
    for (let i = this.next; i < list.length; i++) if (list[i].co === me && !this.repeated(i)) this.sim.run(me, list[i].cmd);
    for (const e of [...this.sending, ...this.outbox]) if (e.type === 'cmd' && !known.has(e.id)) this.sim.run(me, e.c);
    this.sim.version++;
    this.ahead(Math.max(old, Math.floor(this.day)));
  }
  private ahead(day: number) {
    const s = this.sim!, list = this.room.commands;
    for (;;) {
      while (this.nextSeen < list.length && list[this.nextSeen].day <= s.day) { const i = this.nextSeen++; if (list[i].co !== this.company && !this.repeated(i)) s.run(list[i].co, list[i].cmd); }
      if (s.day >= day || s.s.over) return;
      s.tick();
    }
  }
  /** Every frame: brings what you see to the present. Returns the day with fraction. */
  frame(): number {
    if (!this.sim && this.fixed) this.rebuild();
    if (!this.sim) return 0;
    const d = this.day;
    this.ahead(Math.floor(d));
    return Math.max(d, this.sim.day);
  }
  /** Tells the others you are gone for now; opening the room again brings you back. */
  close() {
    if (this.closed) return;
    this.closed = true; clearTimeout(this.timer);
    const body = { code: this.code, key: this.key, since: this.room.count, events: [...this.outbox.splice(0, 39), { type: 'away' }] };
    if (this.company >= 0 && !this.error) { if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) navigator.sendBeacon('/api/room', JSON.stringify(body)); else void this.call(body); }
  }
}
