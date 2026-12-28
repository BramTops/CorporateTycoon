// Playing together: make or join a room, and wait for each other.
import { useState } from 'react';
import { B, COLORS, DIFFICULTY, FUNDS, INDUSTRIES, SPECS, money, pct, winShare, type IndustryId, type Spec } from '../sim/data';
import type { Seat } from '../sim/sim';
import type { Online } from '../net/online';
import type { Rules } from '../net/room';
import { Icon } from './icons';
import { ProductPicture } from './models';

const SEAT_KEY = 'tycoon.seat', KEY_KEY = 'tycoon.key', ROOM_KEY = 'tycoon.room';
export const START_RULES: Rules = { industry: 'aircraft', rivals: 3, difficulty: 1, funds: FUNDS[1] };
const NAMES = [['Horizon Works', 'A. Morgan'], ['Blue Harbor', 'J. Rivers'], ['Summit & Co', 'S. Keller'], ['Redwood Group', 'M. Tanaka'], ['Lighthouse Inc', 'R. Okafor'], ['Copperfield', 'L. Santos'], ['Evergreen Ltd', 'K. Novak'], ['Silverline', 'D. Haddad']];
/** Who you were last time; the first time a random name, so that friends do not all start with the same one. */
export const readSeat = (): Seat => { try { const s = JSON.parse(localStorage.getItem(SEAT_KEY)!) as Seat; if (!s.name) throw 0; return s; } catch { const [name, ceo] = NAMES[Math.floor(Math.random() * NAMES.length)], s: Seat = { name, ceo, spec: 'labor' }; writeSeat(s); return s; } };
export const writeSeat = (s: Seat) => localStorage.setItem(SEAT_KEY, JSON.stringify(s));
/** Proves that you are you when you come back to a room. */
export const playerKey = () => { let k = localStorage.getItem(KEY_KEY); if (!k) localStorage.setItem(KEY_KEY, (k = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''))); return k; };
export const lastRoom = { get: () => localStorage.getItem(ROOM_KEY), set: (c: string | null) => { if (c) localStorage.setItem(ROOM_KEY, c); else localStorage.removeItem(ROOM_KEY); } };

export function SeatFields({ seat, onChange }: { seat: Seat; onChange(s: Seat): void }) {
  return <>
    <div className="fields"><label><small>Company</small><input value={seat.name} maxLength={24} onChange={e => onChange({ ...seat, name: e.target.value })} /></label><label><small>CEO</small><input value={seat.ceo} maxLength={20} onChange={e => onChange({ ...seat, ceo: e.target.value })} /></label></div>
    <h4>Speciality</h4><div className="seg">{(Object.keys(SPECS) as Spec[]).map(s => <button type="button" key={s} className={seat.spec === s ? 'on' : ''} aria-pressed={seat.spec === s} onClick={() => onChange({ ...seat, spec: s })}>{SPECS[s].name}</button>)}</div><p className="dim">{SPECS[seat.spec].text}</p></>;
}
export function RuleFields({ rules, people = 1, onChange }: { rules: Rules; people?: number; onChange(r: Rules): void }) {
  const pick = <K extends keyof Rules>(k: K, list: readonly { v: Rules[K]; name: string }[]) => <div className="seg">{list.map(({ v, name }) => <button type="button" key={name} className={rules[k] === v ? 'on' : ''} aria-pressed={rules[k] === v} onClick={() => onChange({ ...rules, [k]: v })}>{name}</button>)}</div>;
  return <>
    <h4>Industry</h4><div className="industries" role="radiogroup" aria-label="Industry">{(Object.keys(INDUSTRIES) as IndustryId[]).map(k => <button type="button" key={k} role="radio" aria-checked={rules.industry === k} className={'btn' + (rules.industry === k ? ' on' : '')} onClick={() => onChange({ ...rules, industry: k })}><ProductPicture id={k} color={COLORS[0]} /><b>{INDUSTRIES[k].name}</b></button>)}</div>
    <p className="dim">{INDUSTRIES[rules.industry].text}</p>
    <h4>Computer rivals</h4>{pick('rivals', Array.from({ length: 9 - people }, (_, n) => ({ v: n, name: String(n) })).filter(x => people > 1 || x.v > 0))}
    <h4>Difficulty</h4>{pick('difficulty', DIFFICULTY.map((d, i) => ({ v: i, name: d.name })))}
    <h4>Starting funds</h4>{pick('funds', FUNDS.map(f => ({ v: f, name: money(f).replace('.00', '').replace('.0', '') })))}</>;
}

/** Before there is a room. `code`: from an invitation. */
export function Together({ code, busy, onCreate, onJoin, onBack }: { code: string; busy: boolean; onCreate(): void; onJoin(code: string): void; onBack(): void }) {
  const [text, setText] = useState(code), last = lastRoom.get(), clean = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-6);
  return <section className="setup pane short" aria-label="Play together">
    <div className="panel-head"><button className="icon" aria-label="Back" onClick={onBack}><Icon n="left" /></button><h3>Play together</h3><span /></div>
    <div className="screen-body">
      <p className="dim">Up to 8 companies, people and computers mixed. Everybody plays in their own browser. A game stays available for 30 days, so you can stop and continue later.</p>
      <button className="btn primary big" disabled={busy} onClick={onCreate}>Make a room</button>
      <h4>Or join one</h4>
      <form className="join" onSubmit={e => { e.preventDefault(); if (clean.length === 6) onJoin(clean); }}><input aria-label="Room code" placeholder="Code or link" value={text} autoFocus={!!code} onChange={e => setText(e.target.value)} /><button className="btn primary" disabled={busy || clean.length !== 6}>Join</button></form>
      {last && last !== clean && <button className="btn" disabled={busy} onClick={() => onJoin(last)}>Back to room {last}</button>}
    </div></section>;
}

export function Lobby({ online, onLeave }: { online: Online; onLeave(): void }) {
  const room = online.room, me = online.company, host = me === 0, [seat, setSeat] = useState(readSeat), [mine, setMine] = useState<Rules | null>(null), rules = mine ?? room.rules, [copied, setCopied] = useState(false), link = `${location.origin}${location.pathname}?room=${online.code}`, seats = room.seats, total = seats.length + room.rivals;
  const change = (s: Seat) => { setSeat(s); if (s.name.trim()) { writeSeat(s); online.send({ type: 'join', seat: s }); } };
  return <section className="setup pane" aria-label="Room">
    <div className="panel-head"><button className="icon" aria-label="Leave the room" onClick={onLeave}><Icon n="left" /></button><h3>Room {online.code}</h3>{online.offline && <span className="bad">No connection, trying again</span>}</div>
    <div className="screen-body">
      {me < 0 ? <p>{room.count ? (seats.length >= 8 ? 'This room is full.' : 'Joining…') : 'Connecting…'}</p> : <>
        <div className="invite"><input readOnly aria-label="Invitation link" value={link} onFocus={e => e.target.select()} /><button className="btn primary" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {}); }}>{copied ? 'Copied' : 'Copy link'}</button></div>
        <ul className="seats">{seats.map((s, i) => <li key={s.p}><i style={{ background: COLORS[i] }} /><b>{i === me ? seat.name : s.seat.name}</b><small>{i === me ? seat.ceo : s.seat.ceo} · {SPECS[(i === me ? seat : s.seat).spec].name}</small><span className="dim">{i === me ? 'You' : i ? '' : 'Host'}{room.away.has(s.p) ? ' (away)' : ''}</span></li>)}
          {Array.from({ length: room.rivals }, (_, i) => <li key={i} className="dim"><i style={{ background: COLORS[seats.length + i] }} />Computer rival<small>{DIFFICULTY[room.rules.difficulty].name}</small></li>)}</ul>
        <SeatFields seat={seat} onChange={change} />
        {host ? <RuleFields rules={rules} people={seats.length} onChange={r => { setMine(r); online.send({ type: 'set', rules: r }); }} />
          : <p>{INDUSTRIES[rules.industry].name}, {rules.rivals} computer rivals ({DIFFICULTY[rules.difficulty].name}), {money(rules.funds)} to start. The host chooses.</p>}
        <p className="dim">You win with {pct(winShare(total))} of the market at the end of a year, from year {B.winFromYear}.</p>
        {host ? <button className="btn primary big" disabled={total < 2} onClick={() => online.send({ type: 'start' })}>{total < 2 ? 'Waiting for a second company' : `Start with ${seats.length === 1 ? 'only you' : `${seats.length} players`}`}</button> : <p className="waiting">Waiting for {seats[0]?.seat.ceo} to start…</p>}</>}
    </div></section>;
}
