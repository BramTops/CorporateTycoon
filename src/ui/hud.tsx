// The frame around the globe, laid out as in the original: bar on top, map views on the right, console with minimap below.
import { useEffect, useRef, useState } from 'react';
import { B, CAMPAIGNS, CARDS, COLORS, RESOURCES, TRAITS, money, num, pct, winShare } from '../sim/data';
import type { Globe } from '../globe/Globe';
import { dateText, useGame, type Screen } from './ctx';
import { Icon, type IconName } from './icons';
import { gradient, MODES, ramp, regionValue, subs } from './maps';
import { Bar, Chip, Donut, Qualities, Split } from './parts';

export const SPEEDS = [0, 1, 2, 4, 8];

export function TopBar() {
  const { sim, screen, mode, site, setSite, speed, setSpeed, setDialog } = useGame(), me = sim.me, sites = sim.sites(sim.me.id), at = sites.indexOf(site), b = me.books;
  const net = b.sales - b.making - b.research - b.marketing - b.upkeep - b.other, onSite = screen === 'site' || screen === 'marketing', next = (d: number) => setSite(sites[(at + d + sites.length) % sites.length].id);
  return <header className="topbar">
    <button className="tool" aria-label="Options" data-tip="Options" onClick={() => setDialog({ kind: 'options' })}><Icon n="menu" /></button>
    <div className="well date"><b>{dateText(sim.day)}</b></div>
    <div className="well speeds" role="group" aria-label="Game speed">{SPEEDS.map(s => <button key={s} className={speed === s ? 'on' : ''} aria-pressed={speed === s} data-tip={s ? `${s}× speed (+ and −)` : 'Pause (space)'} onClick={() => setSpeed(s)}>{s ? `${s}×` : 'II'}</button>)}</div>
    <div className="well cash" data-tip={`Last week: ${money(net)}`}><b className={me.cash < 0 ? 'bad' : ''}>{money(me.cash)}</b><small className={net < 0 ? 'bad' : 'good'}>{net >= 0 ? '+' : ''}{money(net)}/wk</small></div>
    <div className="well title">{onSite && sites.length > 1 && <button className="icon" aria-label="Previous site" onClick={() => next(-1)}><Icon n="left" /></button>}
      <b>{onSite ? `Office ${at + 1} of ${sites.length}` : MODES.find(m => m.id === mode)!.name}</b>{onSite && sites.length > 1 && <button className="icon" aria-label="Next site" onClick={() => next(1)}><Icon n="right" /></button>}</div>
    <div className="well share" data-tip={`Your share of all sales this year. On the last day of a year, ${pct(winShare(sim.alive.length))} wins the game (from year ${B.winFromYear})\n${sim.alive.map(c => `${c.name}: ${pct(sim.share(c, true))}`).join('\n')}`}>
      <Donut size={34} parts={sim.alive.map(c => ({ value: sim.share(c, true), color: COLORS[c.id] }))} /><b>{pct(sim.share(me, true))}</b><small>of {pct(winShare(sim.alive.length))}</small></div>
    <div className="gap" />
    <div className="well stock">{RESOURCES.map((r, k) => <span key={r.id} data-tip={`${r.name}: ${me.res[k]} points, ${me.led.filter((l, i) => l && sim.s.lands[i].resource === k).length} centres in regions you lead`}><span className={`res r${k}`}><Icon n={r.icon} /></span><b>{me.res[k]}</b></span>)}</div>
  </header>;
}

export function MapModes() {
  const { sim, mode, setMode, sub, setSub, region, act, online } = useGame(), m = MODES.find(x => x.id === mode)!, list = subs(sim, mode);
  const can = region >= 0 && sim.me.known[region] && !sim.sites(sim.me.id).some(x => x.region === region);
  return <aside className="modes">
    {MODES.map(x => <button key={x.id} className={'tool' + (x.id === mode ? ' on' : '')} aria-pressed={x.id === mode} aria-label={x.name} data-tip={`${x.name}\n${x.text}`} onClick={() => { setMode(x.id); setSub(x.id === 'desires' && region >= 0 ? sim.s.lands[region].desires.indexOf(Math.max(...sim.s.lands[region].desires)) : 0); }}><Icon n={x.icon} /></button>)}
    <button className="tool build" disabled={!can} aria-label="Build site" data-tip={can ? `Build a site in ${sim.regions[region].name} for ${money(sim.siteCost(sim.me))}` : 'Build site: select an investigated region first'} onClick={() => act(['newSite', region], 'buy')}><Icon n="build" /></button>
    <div className="glass mode-legend">
      {mode === 'leaders' ? <div className="who">{sim.alive.map(c => { const p = online?.room.seats[c.id]?.p, off = !!p && (online!.room.away.has(p) || online!.room.quit.has(p)); return <span key={c.id} className={off ? 'dim' : ''}><Chip c={c} />{c.name}{p && <small data-tip={off ? 'Not here now' : 'Played by a person'}>{off ? 'away' : online!.you === p ? 'you' : c.ceo}</small>}</span>; })}</div> : <>
        {list.length > 0 && <div className="chips">{list.map((s, i) => <button key={s} className={'chip' + (i === sub ? ' on' : '')} aria-pressed={i === sub} onClick={() => setSub(i)}>{s}</button>)}</div>}
        <div className="legend"><span>{m.low}</span><i style={{ background: gradient(mode) }} /><span>{m.high}</span></div></>}
    </div>
  </aside>;
}

export function News() {
  const { sim, select } = useGame(), [gone, setGone] = useState(0), list = sim.news.filter(n => n.id > gone && sim.day - n.day < 45).slice(-5).reverse();
  return <ul className="news" aria-live="polite">{list.map(n => <li key={n.id}><button className={`notification ${n.tone}`} onClick={() => { if (n.region !== undefined) select(n.region, true); }}><Icon n={n.icon as IconName} /><span>{n.text}</span></button></li>)}
    {list.length > 1 && <li><button className="btn small" onClick={() => setGone(list[0].id)}>Clear</button></li>}</ul>;
}

export function Hand() {
  const { sim, setDialog } = useGame(), me = sim.me;
  return <div className="hand">{me.hand.map((id, i) => { const c = CARDS[id], ok = sim.canAfford(me, id); return <button key={id} className={'mini-card' + (ok ? ' ok' : '') + (c.dirty ? ' dirty' : '')} data-tip={`${c.name}${ok ? '\nReady to play' : '\nNeeds more resource points'}`} aria-label={c.name} onClick={() => setDialog({ kind: 'card', i })}><Icon n={RESOURCES[c.cost.indexOf(Math.max(...c.cost))].icon} /><small>{c.name}</small></button>; })}</div>;
}

const NAV: [Screen, IconName, string, string][] = [['world', 'world', 'World', 'World map'], ['site', 'site', 'Site', 'Your sites: buildings and staff'], ['production', 'hammer', 'Production', 'Price, stock and finances'], ['marketing', 'marketing', 'Marketing', 'Campaigns'], ['research', 'research', 'Research', 'Technologies'], ['stats', 'stats', 'Statistics', 'Graphs and rivals']];

export function Console({ globe }: { globe: { current: Globe | null } }) {
  const { screen, go, sim } = useGame();
  const alert = (s: Screen) => (s === 'research' && !sim.me.queue.length && sim.ePoints(sim.me) > 0) || (s === 'production' && sim.me.demand > sim.output(sim.me) * 1.15 && sim.me.inventory < sim.me.demand);
  return <footer className="console">
    <InfoPanel />
    <div className="centre"><RegionPanel />
      <nav aria-label="Screens">{NAV.map(([s, icon, name, tip], i) => <button key={s} className={'tool' + (screen === s ? ' on' : '')} aria-pressed={screen === s} data-tip={`${tip} (${i + 1})${alert(s) ? (s === 'research' ? '\nYour engineers have nothing to do' : '\nDemand is higher than production') : ''}`} onClick={() => go(s)}><Icon n={icon} /><span>{name}</span>{alert(s) && <i className="dot" />}</button>)}</nav></div>
    <Minimap globe={globe} />
  </footer>;
}

/** Left field: the selected staff, the site, or what the region buys and wants. */
function InfoPanel() {
  const { sim, units, region, screen, site, mode } = useGame(), me = sim.me, u = sim.s.units.find(x => x.id === units[0]);
  if (screen === 'site' || (mode === 'suitability' && region >= 0 && me.known[region])) {
    const r = screen === 'site' ? site.region : region, t = sim.s.lands[r].traits;
    return <section className="well info"><h3>{sim.regions[r].name}</h3><div className="traits">{TRAITS.map((n, k) => <div key={n}><span>{n}</span><Split v={t[k]} /></div>)}</div></section>;
  }
  if (u) {
    const c = u.camp && CAMPAIGNS[u.camp.kind];
    return <section className="well info"><h3><Icon n={c ? c.medium : 'exec'} />{c ? c.name : units.length > 1 ? `${units.length} selected` : 'Sales executive'}</h3>
      {c ? <p>{c.negative ? <>Against <b>{sim.s.cos[u.camp!.focus].name}</b>: image −{pct(c.effect)}</> : <><b>{sim.industry.attrs[u.camp!.focus]}</b> looks {pct(c.effect)} better</>}<br /><span className="dim">Here, and {me.spec === 'marketing' ? 'as much' : 'half as much'} next door</span></p>
        : <><p className="dim">Sells here and up to 2 regions away</p><p>{sim.industry.product} at <b>{money(me.price)}</b></p></>}
      <p className="hint">{sim.moving(u) ? `Lands in ${Math.ceil(u.arrive - sim.day)} days` : 'Right-click a region to go there'}</p></section>;
  }
  if (region < 0) return <section className="well info"><h3>{me.name}</h3><p>{sim.industry.product} at <b>{money(me.price)}</b></p><p className="dim">Selling {num(me.sold)} of {num(me.demand)} wanted a week. Select a region for details.</p></section>;
  if (!me.known[region]) return <section className="well info"><h3>Unknown region</h3><p className="dim">You can only sell where you know the market. The further from your sites, the more an investigation costs.</p></section>;
  if (mode === 'desires') return <section className="well info"><h3>Regional desires</h3><Desires r={region} /></section>;
  const fill = (id: number) => { const c = sim.s.cos[id]; return c.demand ? Math.min(1, c.sold / c.demand) : 0; };
  const rows = sim.alive.filter(c => sim.want[region][c.id] > 0.005).sort((a, b) => sim.want[region][b.id] - sim.want[region][a.id]);
  return <section className="well info"><h3>This region's sales</h3>{rows.length ? <table><thead><tr><th>Company</th><th className="num">Sold</th><th className="num">Demand</th></tr></thead><tbody>
    {rows.slice(0, 5).map(c => <tr key={c.id}><td><Chip c={c} />{c.name}</td><td className="num">{(sim.want[region][c.id] * fill(c.id)).toFixed(1)}</td><td className="num">{sim.want[region][c.id].toFixed(1)}</td></tr>)}</tbody></table> : <p className="dim">Nobody sells here yet</p>}</section>;
}
export function Desires({ r }: { r: number }) {
  const { sim } = useGame(), d = sim.s.lands[r].desires, most = Math.max(...d);
  return <div className="traits">{sim.industry.attrs.map((a, k) => <div key={a}><span>{a}</span><Bar v={d[k] / 0.5} tone={d[k] === most ? 'ok' : ''} tip={`${pct(d[k])} of what counts here`} /></div>)}</div>;
}

function RegionPanel() {
  const { sim, region: picked, units, act, setDialog, screen, site, select } = useGame(), me = sim.me, region = screen === 'site' ? site.region : picked;
  if (region < 0) return <section className="well region"><p className="dim">Click a region on the globe. Right-click to send selected staff.</p></section>;
  const reg = sim.regions[region], look = me.looking.find(l => l.r === region);
  if (!me.known[region]) {
    const { cost, weeks } = sim.lookCost(me, region);
    return <section className="well region"><div><h2>{reg.name}</h2>{look ? <><Bar v={1 - look.left / look.total} /> <small>{look.left} weeks left</small></> : <small>Not investigated · {money(cost)} · {weeks} weeks</small>}</div>
      {!look && <button className="btn primary flash" disabled={me.cash < cost} onClick={() => act(['investigate', region], 'buy')}><Icon n="search" />Investigate region</button>}</section>;
  }
  const movable = units.some(id => sim.s.units.some(u => u.id === id && u.at !== region && !sim.moving(u))), k = sim.s.lands[region].resource, all = sim.s.cos.reduce((n, c) => n + (c.alive ? c.rev[region] : 0), 0);
  return <section className="well region"><Donut size={54} parts={sim.alive.map(c => ({ value: c.rev[region], color: COLORS[c.id] }))} />
    <div><h2>{reg.name}{k >= 0 && <span className={`res r${k}`} data-tip={`${RESOURCES[k].name} centre`}><Icon n={RESOURCES[k].icon} /></span>}</h2><small>52-week gross revenue {money(all)} · yours {pct(sim.regionShare(me, region))}</small></div>
    {movable && <button className="btn primary" onClick={() => act(['move', units, region], 'connect')}><Icon n="plane" />Send here</button>}
    <button className="btn" onClick={() => { if (region !== picked) select(region); setDialog({ kind: 'region' }); }}><Icon n="search" />Analyze region</button></section>;
}

function Minimap({ globe }: { globe: { current: Globe | null } }) {
  const { sim, mode, sub, region, screen, go } = useGame(), ref = useRef<HTMLCanvasElement>(null), W = 344, H = 172;
  const paths = useRef<Path2D[]>([]), view = useRef<HTMLElement>(null);
  if (!paths.current.length) paths.current = sim.regions.map(r => { const p = new Path2D(); for (const ring of r.rings) { ring.forEach(([lon, lat], i) => { if (i && i % 4 && i < ring.length - 1) return; const x = ((lon + 180) / 360) * W, y = ((84 - lat) / 142) * H; if (i) p.lineTo(x, y); else p.moveTo(x, y); }); p.closePath(); } return p; });
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);
    paths.current.forEach((p, r) => { const l = sim.leader(r); ctx.fillStyle = !sim.me.known[r] ? '#3a4656' : mode === 'leaders' ? (l < 0 ? '#6f8194' : COLORS[l]) : ramp(mode, regionValue(sim, mode, sub, r)); ctx.fill(p, 'evenodd'); });
    if (region >= 0) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke(paths.current[region]); }
  });
  useEffect(() => {
    let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); const g = globe.current, el = view.current; if (!g || !el) return; const { lat, lon, span } = g.looking, w = (span * 2) / 360, t = `translate(${(((lon + 180) / 360 - w / 2) * 100 / w).toFixed(1)}%, ${(((84 - lat) / 142 - w * 0.6) * 100 / (w * 1.2)).toFixed(1)}%)`; el.style.width = `${w * 100}%`; el.style.height = `${w * 120}%`; if (el.style.transform !== t) el.style.transform = t; };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [globe]);
  return <div className="well minimap" data-tip="Click to go there" onPointerDown={e => { if (screen === 'site') go('world'); const b = ref.current!.getBoundingClientRect(); globe.current?.flyToPlace(84 - ((e.clientY - b.top) / b.height) * 142, ((e.clientX - b.left) / b.width) * 360 - 180); }}>
    <div><canvas ref={ref} width={W} height={H} /><i ref={view} /></div></div>;
}
export { Qualities };
