// Three players in one room with a slow, unreliable connection and a simulated clock: all must end with exactly the same game.
// node scripts/nettest.ts [minutes=12] [games=2]
import { readFileSync } from 'node:fs';
import { handle, memoryStore } from '../api/room.ts';
import { think } from '../src/sim/ai.ts';
import type { Command, Region, Seat } from '../src/sim/sim.ts';
import { Online, type Post } from '../src/net/online.ts';
import { Room, type Stamped } from '../src/net/room.ts';

const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const regions = JSON.parse(readFileSync(new URL('../public/data/regions.json', import.meta.url), 'utf8')) as Region[];
let seed = 5; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const realNow = Date.now, fail = (m: string): never => { throw new Error(m); };

for (let g = 0; g < +(arg.games ?? 2); g++) {
  const store = memoryStore(), timers: { at: number; f: () => void }[] = [];
  let now = 1e12, lost = 0, calls = 0;
  Date.now = () => now;
  const timeout = globalThis.setTimeout, clear = globalThis.clearTimeout;
  globalThis.setTimeout = ((f: () => void, ms = 0) => { const t = { at: now + ms, f }; timers.push(t); return t; }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((t: (typeof timers)[0]) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); }) as unknown as typeof clearTimeout;
  const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
  const call: Post = async body => {
    calls++;
    await wait(rnd() < 0.03 ? 6000 : 20 + rnd() * 250); // sometimes longer than the margin of a command
    const r = await handle(new Request('http://x/api/room', { method: 'POST', body: JSON.stringify(body) }), store), data = await r.json();
    await wait(20 + rnd() * 250);
    if ('code' in body && rnd() < 0.04) { lost++; throw new Error('answer lost'); }
    return { status: r.status, data };
  };
  const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
  const run = async (ms: number, each?: () => void) => { for (const end = now + ms; now < end;) { now += 50; for (const t of timers.filter(t => t.at <= now)) { timers.splice(timers.indexOf(t), 1); t.f(); } await flush(); each?.(); } };

  const seat = (i: number): Seat => ({ name: `P${i}`, ceo: 'x', spec: (['labor', 'marketing', 'research'] as const)[i] }), keys = [0, 1, 2].map(i => `key-of-player-number-${i}`), players: Online[] = [];
  const making = Online.create(regions, keys[0], { type: 'open', rules: { industry: 'cars', rivals: 2, difficulty: 2, funds: 10e6 }, seed: 9 + g, seat: seat(0) }, () => {}, call);
  await run(14_000); players.push(await making); void players[0].sync();
  for (const i of [1, 2]) { const p = new Online(regions, players[0].code, keys[i], () => {}, call, () => now + i * 4321); p.send({ type: 'join', seat: seat(i) }); players.push(p); } // their clocks are wrong
  await run(15_000); players[1].send({ type: 'start' }); await run(15_000); if (players[0].room.started) fail('a guest started the game');
  players[0].send({ type: 'start' }); await run(15_000);
  if (players.some(p => !p.room.started)) fail('not started: ' + players.map(p => [p.error, p.offline, p.room.count, p.company].join('/')).join(', '));
  let ms = 0, jumps = 0; const days = [0, 0, 0];
  await run(+(arg.minutes ?? 12) * 60_000, () => {
    ms += 50;
    players.forEach((p, i) => {
      p.frame();
      if (!p.sim) return;
      if (p.sim.day < days[i]) jumps++; days[i] = p.sim.day;
      // The computer decides for the players, but through the network like a person
      if (ms % 1500 === i * 500 && p.sim.me.alive) {
        const real = p.sim, twin = new (real.constructor as new (r: Region[], s: unknown) => typeof real)(regions, structuredClone(real.s)), me = p.company, list: Command[] = [];
        for (const k of ['investigate', 'hire', 'build', 'newSite', 'setPrice', 'move', 'research', 'unqueue', 'campaign', 'endCampaign', 'discard', 'play'] as const) {
          const f = twin[k] as (...a: unknown[]) => string | undefined;
          (twin as unknown as Record<string, unknown>)[k] = (c: number, ...a: unknown[]) => { const e = f.call(twin, c, ...a); if (!e) list.push([k, ...a.filter(x => x !== undefined), ...(k === 'play' && a.length < 2 ? [-1] : [])] as Command); return e; };
        }
        twin.s.cos[me].ai = 2; think(twin, twin.s.cos[me]);
        for (const c of list) p.command(c);
      }
    });
    if (ms % 40_000 === 0) players[(ms / 40_000) % 3].send({ type: 'speed', v: [4, 8, 0, 8, 2][(ms / 40_000) % 5] });
    if (ms === 200_000) { players[2].close(); }
    if (ms === 260_000) { const p = new Online(regions, players[0].code, keys[2], () => {}, call); void p.sync(); players[2] = p; days[2] = 0; } // comes back in a fresh tab
  });
  for (const p of players) p.send({ type: 'speed', v: 0 });
  await run(12_000);
  const states = players.map(p => JSON.stringify((p as unknown as { fixed: { s: unknown } }).fixed.s));
  if (new Set(states).size !== 1) fail('the players see different games');
  if (players.some(p => p.drift)) fail('checksums differ');
  // The same list, read again from the start, gives the same room
  const again = new Room(), all = await store.sync(`tycoon:room:${players[0].code}`, [], 0, null); for (const e of all.events as Stamped[]) again.add(e);
  if (JSON.stringify(again.commands) !== JSON.stringify(players[1].room.commands)) fail('the list is read differently');
  const s = players[0].sim!;
  console.log(`game ${g}: day ${s.day}, ${again.commands.length} commands, ${lost} lost answers, ${calls} calls, ${jumps} times back in time, list ${Math.round(JSON.stringify(all.events).length / 1024)} kB [${s.s.cos.map(c => `${c.name} ${Math.round(s.share(c) * 100)}%`).join(', ')}]`);
  for (const p of players) p.close();
  Date.now = realNow; globalThis.setTimeout = timeout; globalThis.clearTimeout = clear;
}
