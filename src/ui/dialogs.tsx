// Title, new game, and everything that opens over the map.
import { useEffect, useState } from 'react';
import { B, CARDS, COLORS, RESOURCES, money, pct, winShare } from '../sim/data';
import type { Setup } from '../sim/sim';
import { FX, fxOn, isQuality, setFx, setQuality, type FxId } from '../globe/world/fx';
import { useGame } from './ctx';
import { Desires } from './hud';
import { Icon } from './icons';
import { readSeat, RuleFields, SeatFields, START_RULES, writeSeat } from './lobby';
import { Bar, Chip, CostPips, Modal } from './parts';
import { play, setSoundOn, soundOn } from './sound';

export function Title({ saved, onNew, onTogether, onResume }: { saved: string | null; onNew(): void; onTogether(): void; onResume(): void }) {
  const [help, setHelp] = useState(false);
  return <main className="splash"><div className="launch">
    <div><h1>Corporate<br />Tycoon</h1><p>Build it, sell it, own the world market.</p></div>
    <nav>
      <button autoFocus onClick={onNew}>New game <span>→</span></button>
      <button onClick={onTogether}>Play together</button>
      <button disabled={!saved} onClick={onResume}>Resume {saved && <small>{saved}</small>}</button>
      <button onClick={() => setHelp(true)}>How to play</button>
    </nav></div>
    {help && <Help onClose={() => setHelp(false)} />}</main>;
}

export function Help({ onClose }: { onClose(): void }) {
  return <Modal title="How to play" onClose={onClose}>
    <p><b>Goal.</b> Have 55 to 65% of all sales on the last day of a year, from year {B.winFromYear}. The fewer rivals are left, the more you need. Going bankrupt ends the game.</p>
    <ol className="help">
      <li><b>Investigate</b> a region next to yours, then send your sales executive there. They sell in that region and up to 2 regions away.</li>
      <li>Hire <b>workers</b> until production meets demand, then try other <b>prices</b>.</li>
      <li>Build an <b>engineering lab</b> and develop what your regions want.</li>
      <li>Create <b>campaigns</b>. A campaign must be sent to a region, just like an executive.</li>
      <li>Lead regions with a <b>resource centre</b> for points. Points pay for action cards.</li>
      <li>Higher sales bring new executives at the end of each year.</li>
      <li><b>Playing together:</b> make a room and send the link. The clock is shared and anybody can pause it.</li>
    </ol>
    <table className="keys"><tbody>{[['Left click', 'Select a region or your staff (Shift adds)'], ['Right click', 'Send the selected staff there'], ['Space', 'Pause'], ['+ and −', 'Game speed'], ['1 to 6', 'World, site, production, marketing, research, statistics'], ['W A S D', 'Move over the globe'], ['Esc', 'Back to the world map']].map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table>
  </Modal>;
}

export function NewGame({ onStart, onBack }: { onStart(s: Setup): void; onBack(): void }) {
  const [seat, setSeat] = useState(readSeat), [rules, setRules] = useState(START_RULES), ok = seat.name.trim().length > 0;
  return <form className="setup pane" onSubmit={e => { e.preventDefault(); if (!ok) return; writeSeat(seat); onStart({ ...rules, seats: [{ ...seat, name: seat.name.trim(), ceo: seat.ceo.trim() || 'The CEO' }], seed: Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9) }); }}>
    <div className="panel-head"><button type="button" className="icon" aria-label="Back" onClick={onBack}><Icon n="left" /></button><h3>New company</h3><span /></div>
    <div className="screen-body">
      <SeatFields seat={seat} onChange={setSeat} /><RuleFields rules={rules} onChange={setRules} />
      <p className="dim">You win with {pct(winShare(rules.rivals + 1))} of the market at the end of a year, from year {B.winFromYear}.</p>
      <button className="btn primary big" disabled={!ok}>Start company</button>
    </div></form>;
}

/** Direct Action Card with the buttons of the original: previous, play, discard, done, next. */
export function CardDialog({ i }: { i: number }) {
  const { sim, setDialog, act, region } = useGame(), me = sim.me, id = me.hand[i], card = CARDS[id], foes = sim.alive.filter(c => c !== sim.me), [foe, setFoe] = useState(foes[0]?.id ?? -1), n = me.hand.length;
  if (!card) return null;
  const go = (d: number) => setDialog({ kind: 'card', i: (i + d + n) % n }), known = region >= 0 && me.known[region], ready = card.target !== 'region' || known;
  return <Modal title="Direct action" icon="card" onClose={() => setDialog(null)}>
    <div className="card-view"><button className="btn" aria-label="Previous card" disabled={n < 2} onClick={() => go(-1)}><Icon n="left" /></button>
      <article className={'big-card' + (card.dirty ? ' dirty' : '')}><h2>{card.name}</h2><p>{card.text}</p>
        <CostPips card={card} have={me.res} />{!!card.money && <small className={me.cash < card.money ? 'bad' : ''}>and {money(card.money)}</small>}
        {card.target === 'rival' && <div className="chips center">{foes.map(c => <button key={c.id} className={'chip' + (foe === c.id ? ' on' : '')} aria-pressed={foe === c.id} onClick={() => setFoe(c.id)}><Chip c={c} />{c.name}</button>)}</div>}
        {card.target === 'region' && <p className={known ? '' : 'bad'}>{known ? <>In <b>{sim.regions[region].name}</b>, the selected region</> : 'First select a region you investigated'}</p>}
      </article>
      <button className="btn" aria-label="Next card" disabled={n < 2} onClick={() => go(1)}><Icon n="right" /></button></div>
    <div className="actions"><small className="dim">Card {i + 1} of {n}</small><button className="btn danger" onClick={() => { act(['discard', i], 'remove'); setDialog(null); }}>Discard</button><button className="btn" onClick={() => setDialog(null)}>Done</button>
      <button className="btn primary" disabled={!sim.canAfford(me, id) || !ready} onClick={() => { if (act(['play', i, card.target === 'rival' ? foe : region], 'unlock')) setDialog(null); }}>Play</button></div>
  </Modal>;
}

export function RegionDialog() {
  const { sim, region, setDialog } = useGame(), me = sim.me, cos = sim.alive, price = sim.listPrice(region), total = cos.reduce((n, c) => n + c.rev[region], 0);
  return <Modal wide title={`Analysis of ${sim.regions[region].name}`} icon="search" onClose={() => setDialog(null)}>
    <div className="kvs"><div className="kv"><small>Wealth</small><Bar v={sim.regions[region].wealth} /></div><div className="kv"><small>Buyers a week, at most</small><b>{sim.potential(region).toFixed(1)}</b></div><div className="kv"><small>Usual price here</small><b>{money(price)}</b></div></div>
    <div className="two"><div><h4>Regional desires</h4><Desires r={region} /></div>
      <div><h4>How people see your product</h4><div className="traits">{(() => { const img = cos.map(c => sim.image(c, region)), own = cos.indexOf(me), most = Math.max(...img.flat()); return sim.industry.attrs.map((a, k) => { const best = cos[img.map(x => x[k]).indexOf(Math.max(...img.map(x => x[k])))]; return <div key={a}><span>{a}</span><Bar v={(img[own]?.[k] ?? 0) / most} tone={best === me ? 'ok' : ''} tip={`Best here: ${best.name}`} /></div>; }); })()}</div></div></div>
    <h4>Companies here, past 52 weeks</h4><div className="table-wrap flat"><table><thead><tr><th>Company</th><th className="num">Revenue</th><th className="num">Share</th><th className="num">Demand now</th><th className="num">Shops</th><th className="num">Price</th></tr></thead><tbody>
      {[...cos].sort((a, b) => b.rev[region] - a.rev[region]).map(c => <tr key={c.id}><td><Chip c={c} />{c.name}</td><td className="num">{money(c.rev[region])}</td><td className="num">{total ? pct(c.rev[region] / total) : '–'}</td><td className="num">{sim.want[region][c.id].toFixed(1)}</td><td className="num">{pct(Math.min(1, sim.presence(c, region)))}</td><td className="num">{money(c.price)}</td></tr>)}</tbody></table></div>
  </Modal>;
}

export const QUIET_KEY = 'tycoon.noReport';
export function ReportDialog() {
  const { sim, closeReport } = useGame(), r = sim.report!, [quiet, setQuiet] = useState(false);
  useEffect(() => play('announce'), []);
  const done = () => { if (quiet) localStorage.setItem(QUIET_KEY, '1'); closeReport(); };
  return <Modal title={`Report of year ${r.year}`} icon="stats" onClose={done}>
    <div className="kvs"><div className="kv"><small>Gross income</small><b className="hero-n">{money(r.revenue)}</b></div><div className="kv"><small>Market share</small><b className="hero-n">{pct(r.share)}</b></div><div className="kv"><small>New executives</small><b className="hero-n">{r.execs}</b></div></div>
    {r.execs === 0 && <p className="dim">The next executive joins at yearly sales of {money(sim.nextExec(sim.me))}.</p>}
    <h4>Market share this year</h4><div className="bars">{r.shares.map(x => <div key={x.co}><span><Chip c={sim.s.cos[x.co]} />{sim.s.cos[x.co].name}</span><span className="pbar"><i style={{ width: `${x.share * 100}%`, background: COLORS[x.co] }} /></span><b>{pct(x.share)}</b></div>)}</div>
    <h4>Resource centres you lead</h4><div className="centres">{RESOURCES.map((s, k) => <div key={s.id}><span className={`res r${k}`}><Icon n={s.icon} /></span><small>{s.name}</small><b>{r.centres[k]}</b><small>{r.points[k]} to spend</small></div>)}</div>
    {r.card && <p>New action card: <b>{CARDS[r.card].name}</b></p>}
    <div className="actions"><label className="check"><input type="checkbox" checked={quiet} onChange={e => setQuiet(e.target.checked)} />Don't show this again</label><button autoFocus className="btn primary" onClick={done}>Continue</button></div>
  </Modal>;
}

export function GameOver({ onMenu }: { onMenu(): void }) {
  const { sim } = useGame(), o = sim.me.alive ? sim.s.over! : { winner: -1, why: 'Your company went bankrupt.' }, won = o.winner === sim.me.id;
  useEffect(() => play(won ? 'unlock' : 'gameOver'), []);
  return <div className="gameover"><div className="glass" role="alertdialog" aria-label={won ? 'You won' : 'Game over'}><h1 className={won ? 'good' : ''}>{won ? 'The market is yours' : 'Game over'}</h1><p>{o.why}</p>
    <div className="bars">{[...sim.s.cos].sort((a, b) => sim.share(b) - sim.share(a)).map(c => <div key={c.id}><span><Chip c={c} />{c.name}</span><span className="pbar"><i style={{ width: `${sim.share(c) * 100}%`, background: COLORS[c.id] }} /></span><b>{c.alive ? pct(sim.share(c)) : 'bankrupt'}</b></div>)}</div>
    <button autoFocus className="btn primary big" onClick={onMenu}>Main menu</button></div></div>;
}

export interface MapSettings { aa: boolean }
export function Options({ map, setMap, onFx, onHelp, onMenu }: { map: MapSettings; setMap(m: MapSettings): void; onFx(): void; onHelp(): void; onMenu(): void }) {
  const { setDialog, online } = useGame(), [, bump] = useState(0), [sound, setSound] = useState(soundOn), [report, setReport] = useState(() => !localStorage.getItem(QUIET_KEY));
  const redo = () => { bump(n => n + 1); onFx(); };
  return <Modal title="Options" icon="menu" onClose={() => setDialog(null)}>
    <div className="options">
      <span>Quality</span><div className="seg">{(['low', 'high'] as const).map(q => <button key={q} className={isQuality(q) ? 'on' : ''} onClick={() => { setQuality(q); redo(); }}>{q === 'low' ? 'Low' : 'High'}</button>)}</div>
        <span>Effects</span><div className="seg fx">{(Object.keys(FX) as FxId[]).map(id => <button key={id} className={fxOn(id) ? 'on' : ''} aria-pressed={fxOn(id)} onClick={() => { setFx(id, !fxOn(id)); redo(); }}>{id === 'locked' ? 'Dim unknown regions' : FX[id]}</button>)}</div>
      <span>Smooth edges</span><div className="seg">{[true, false].map(v => <button key={String(v)} className={map.aa === v ? 'on' : ''} onClick={() => setMap({ ...map, aa: v })}>{v ? 'On' : 'Off'}</button>)}</div>
      <span>Sound</span><div className="seg">{[true, false].map(v => <button key={String(v)} className={sound === v ? 'on' : ''} onClick={() => { setSoundOn(v); setSound(v); }}>{v ? 'On' : 'Off'}</button>)}</div>
      <span>Yearly report</span><div className="seg">{[true, false].map(v => <button key={String(v)} className={report === v ? 'on' : ''} onClick={() => { if (v) localStorage.removeItem(QUIET_KEY); else localStorage.setItem(QUIET_KEY, '1'); setReport(v); }}>{v ? 'Show' : 'Hide'}</button>)}</div>
    </div>
    <div className="actions">{online && <button className="btn" data-tip="Your company plays on without you. Join the room again to take it back" onClick={() => { online.send({ type: 'quit' }); onMenu(); }}>Hand over to the computer</button>}<button className="btn" onClick={onMenu}>{online ? 'Leave for now' : 'Save and go to the main menu'}</button><button className="btn" onClick={onHelp}>How to play</button><button className="btn primary" onClick={() => setDialog(null)}>Back to the game</button></div>
  </Modal>;
}
