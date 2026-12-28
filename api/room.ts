import { createHash, randomInt } from 'node:crypto';
import { Redis } from '@upstash/redis';

// A room is one list of events that only grows. The server adds the time and the sender; the browsers work out the rest (src/net/room.ts).
// Looking for news costs one Redis command, so the free plan (500,000 a month, shared with Orthodrome) goes a long way.
const key = (code: string) => `tycoon:room:${code}`; // Orthodrome uses `scores:`
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
const KEEP_SECONDS = 30 * 24 * 3600, MAX_EVENTS = 40_000, MAX_BATCH = 40, MAX_BYTES = 4_000;
const TYPES = new Set(['open', 'set', 'join', 'quit', 'start', 'speed', 'cmd', 'beat', 'away']);

/** The three things a room needs from its storage. */
export interface Store {
  create(key: string, event: object, ttl: number): Promise<boolean>;
  /** Adds events (none if the room does not exist) and returns the length and everything from `since`. */
  sync(key: string, events: object[], since: number, ttl: number | null): Promise<{ length: number | null; events: unknown[] }>;
}
const upstash = (r: Redis): Store => ({
  async create(k, e, ttl) { const [n] = await r.pipeline().rpush(k, e).expire(k, ttl).exec<[number, number]>(); return n === 1; },
  async sync(k, events, since, ttl) {
    if (!events.length) return { length: null, events: await r.lrange(k, since, -1) };
    const p = r.pipeline().rpushx(k, ...events).lrange(k, since, -1);
    if (ttl) p.expire(k, ttl);
    const [length, list] = await p.exec<[number, unknown[]]>();
    return { length, events: list };
  },
});
/** For `npm run dev`: rooms live as long as the dev server. */
export function memoryStore(): Store {
  const rooms = new Map<string, unknown[]>();
  return {
    async create(k, e) { if (rooms.has(k)) return false; rooms.set(k, [e]); return true; },
    async sync(k, events, since) { const l = rooms.get(k); l?.push(...JSON.parse(JSON.stringify(events))); return { length: l?.length ?? 0, events: l?.slice(since) ?? [] }; },
  };
}
function redisStore(): Store | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL, token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? upstash(new Redis({ url, token })) : null;
}
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function handle(request: Request, store: Store | null): Promise<Response> {
  if (!store) return json({ error: 'Multiplayer is not set up on this server' }, 503);
  let body: { code?: unknown; key?: unknown; since?: unknown; events?: unknown };
  try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!body || typeof body.key !== 'string' || body.key.length < 16 || body.key.length > 64) return json({ error: 'Invalid key' }, 400);
  if (!Array.isArray(body.events) || body.events.length > MAX_BATCH) return json({ error: 'Invalid events' }, 400);
  // The key stays secret: with the public hash nobody can play for somebody else
  const now = Date.now(), you = createHash('sha256').update(body.key).digest('hex').slice(0, 16);
  for (const e of body.events) if (!e || typeof e !== 'object' || !TYPES.has(e.type) || JSON.stringify(e).length > MAX_BYTES) return json({ error: 'Invalid event' }, 400);
  const events = body.events.map((e: { type: string }) => ({ ...e, t: now, p: you }));
  try {
    if (body.code === undefined) {
      if (events.length !== 1 || events[0].type !== 'open') return json({ error: 'Invalid events' }, 400);
      for (let i = 0; i < 3; i++) {
        const code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
        if (await store.create(key(code), events[0], KEEP_SECONDS)) return json({ code, you, now, events });
      }
      return json({ error: 'Try again' }, 503);
    }
    const since = Number(body.since);
    if (typeof body.code !== 'string' || !CODE_RE.test(body.code) || !Number.isInteger(since) || since < 0) return json({ error: 'Invalid room' }, 400);
    if (since > MAX_EVENTS) return json({ error: 'This game has become too long' }, 409);
    const r = await store.sync(key(body.code), events, since, events.some(e => e.type === 'beat') ? KEEP_SECONDS : null);
    if (r.length === 0 || (since === 0 && !r.events.length)) return json({ error: 'This room does not exist' }, 404);
    return json({ you, now, events: r.events });
  } catch (e) {
    console.error('POST /api/room failed', e);
    return json({ error: 'The server could not be reached' }, 500);
  }
}
export const POST = (request: Request) => handle(request, redisStore());
