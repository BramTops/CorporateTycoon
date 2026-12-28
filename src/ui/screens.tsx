// The five office screens. They cover the left part of the globe, as in the original, so the map stays usable beside them.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { B, BUILDINGS, CAMPAIGNS, COLORS, KINDS, TIER_WORK, money, num, pct, type BuildingKind, type CampaignKind, type Tech } from '../sim/data';
import type { Command, Sample } from '../sim/sim';
import { grade, useGame, type Screen } from './ctx';
import { Icon, type IconName } from './icons';
import { Product, SiteView } from './models';
import { play } from './sound';
import { Bar, Chip, Qualities, Slider } from './parts';

function Frame({ title, icon, points, className = '', children }: { title: string; icon: IconName; points?: string; className?: string; children: ReactNode }) {
  const { go } = useGame();
  return <section className={`screen pane ${className}`} aria-label={title}>
    <div className="panel-head"><h3><Icon n={icon} />{title}</h3>{points && <span className="epts">{points}</span>}<button className="icon" aria-label="Back to the world map" onClick={() => go('world')}><Icon n="close" /></button></div>
    <div className="screen-body">{children}</div></section>;
}
export function ScreenView({ screen }: { screen: Screen }) {
  switch (screen) { case 'site': return <SiteScreen />; case 'production': return <ProductionScreen />; case 'marketing': return <MarketingScreen />; case 'research': return <ResearchScreen />; case 'stats': return <StatsScreen />; default: return null; }
}
const bestTier = (techs: string[], all: Tech[]) => Math.max(0, ...techs.map(t => all.find(x => x.id === t)!.tier));

const qty = (v: number) => (v < 100 ? v.toFixed(1) : num(v));

// ---------- site ----------

const DEPT = { factory: 'production', lab: 'research', marketing: 'marketing' } as const;
/** The whole screen is the company site in 3D, with the picked building beside it. */
function SiteScreen() {
  const { sim, site, go, aa } = useGame(), [kind, setKind] = useState<BuildingKind | null>(null), [preview, setPreview] = useState(false), land = sim.regions[site.region], staff = sim.staff(site);
  useEffect(() => setPreview(false), [kind, site.id]);
  return <>
    <SiteView site={site} place={{ lat: land.lat, wealth: land.wealth, staff }} color={COLORS[sim.me.id]} sel={kind} preview={preview} aa={aa} onSelect={k => { setKind(k); play(k ? 'select' : 'close'); }} onOpen={k => { setKind(k); if (isDept(k) && site.b[k].level) go(DEPT[k]); }} />
    <aside className="site-side pane" aria-label="Site">
      <div className="panel-head"><h3><Icon n="site" />{land.name}</h3>{kind && <button className="btn small" onClick={() => setKind(null)}>Overview</button>}<button className="icon" aria-label="Back to the world map" onClick={() => go('world')}><Icon n="close" /></button></div>
      <div className="screen-body">{site.opens > 0 && <div className="callout"><Icon n="build" /><span>This site is ready in {site.opens} weeks</span></div>}
        {kind ? <BuildingPanel kind={kind} preview={preview} setPreview={setPreview} /> : <>
          <dl><dt>Employees</dt><dd>{num(staff)}</dd><dt>Salaries</dt><dd>{money(staff * sim.salary(site))}/wk</dd><dt>Maintenance</dt><dd>{money(sim.upkeep(site))}/wk</dd></dl>
          <div className="kv morale"><small>Morale {pct(site.morale)}</small><Bar v={site.morale} tone={site.morale > 0.6 ? 'ok' : site.morale > 0.35 ? 'warn' : 'bad'} tip="Recreation raises it, losing the lead in this region lowers it" /></div>
          <h4>Buildings</h4><div className="pick">{KINDS.map(k => { const b = site.b[k], next = BUILDINGS[k].levels[b.level]; return <button key={k} className={'row' + (b.level ? '' : ' slot')} onClick={() => { setKind(k); play('select'); }}><span className="row-label">{b.level ? BUILDINGS[k].levels[b.level - 1].name : BUILDINGS[k].name}<small>{b.left ? `Building, ${b.left} weeks left` : next ? `${b.level ? 'Upgrade' : 'Build'} for ${money(next.cost)}` : 'Fully upgraded'}</small></span><span className="levels" role="img" aria-label={`Level ${b.level} of ${BUILDINGS[k].levels.length}`}>{BUILDINGS[k].levels.map((_, i) => <i key={i} className={i < b.level ? 'on' : i === b.level && b.left ? 'busy' : ''} />)}</span></button>; })}</div></>}</div>
    </aside></>;
}
const isDept = (k: BuildingKind): k is keyof typeof DEPT => k in DEPT;
export function BuildingPanel({ kind, preview, setPreview }: { kind: BuildingKind; preview?: boolean; setPreview?(v: boolean): void }) {
  const { sim, site, act, go, screen } = useGame(), type = BUILDINGS[kind], b = site.b[kind], cur = b.level ? type.levels[b.level - 1] : null, next = type.levels[b.level], staffed = kind === 'factory' || kind === 'lab' || kind === 'marketing';
  const now = b.left ? next : null;
  return <div className="building">
    <h2>{cur?.name ?? type.name}</h2><p className="dim">{type.text}</p>
    {cur && <dl><dt>Maintenance</dt><dd>{money(cur.upkeep)}/yr</dd>{staffed && <><dt>Productivity</dt><dd>{sim.efficiency(site, kind).toFixed(2)}</dd><dt>{type.staff}</dt><dd>{b.staff} / {cur.staff}</dd><dt>Weekly salary</dt><dd>{money(sim.salary(site))}</dd></>}</dl>}
    {cur && staffed && <><small className="dim">Hire or fire with the slider</small><Slider value={b.staff} max={cur.staff!} label={type.staff!} onChange={n => act(['hire', site.id, kind, n], 'type')} />
      {screen === 'site' && <button className="btn" onClick={() => go(DEPT[kind])}>Go inside</button>}</>}
    {now ? <div className="upgrade"><b>Building {now.name}</b><Bar v={1 - b.left / now.weeks} tone="warn" /><small>{b.left} weeks left</small></div>
      : next ? <div className="upgrade"><b>{cur ? 'Next upgrade' : 'Build'}: {next.name}</b><dl><dt>Construction cost</dt><dd>{money(next.cost)}</dd><dt>Construction time</dt><dd>{next.weeks} weeks</dd><dt>Maintenance</dt><dd>{money(next.upkeep)}/yr</dd>
        {next.prod && <><dt>Base productivity</dt><dd>{next.prod.toFixed(2)}</dd><dt>Max staff</dt><dd>{next.staff}</dd></>}{kind === 'sales' && <><dt>Selling radius</dt><dd>{next.value} region{next.value! > 1 ? 's' : ''}</dd></>}</dl>
        {setPreview && cur && <button className="btn" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Show what is there now' : 'Preview the upgrade'}</button>}
        <button className="btn primary" disabled={sim.me.cash < next.cost || site.opens > 0} data-tip={sim.me.cash < next.cost ? `You need ${money(next.cost - sim.me.cash)} more` : undefined} onClick={() => act(['build', site.id, kind], 'upgrade')}>{cur ? 'Upgrade' : 'Build'} for {money(next.cost)}</button></div>
        : <p className="good">Fully upgraded</p>}
  </div>;
}

// ---------- production ----------

function ProductionScreen() {
  const { sim, act, site, go } = useGame(), me = sim.me, { cost, hours } = sim.unit(me), [text, setText] = useState(String(me.price)), [typing, setTyping] = useState(false), b = me.books;
  const value = typing ? Number(text) || me.price : me.price, demand = sim.demandAt(me, value), made = sim.output(me), full = sim.output(me, true);
  const gross = b.making + b.research + b.marketing + b.upkeep + b.other, line = b.sales - gross;
  const set = (p: number) => { if (act(['setPrice', p], 'toggle')) { setTyping(false); setText(String(Math.round(p))); } };
  return <Frame title="Production" icon="hammer">
    <div className="two">
      <div className="product-box"><Product id={sim.s.industry} tier={bestTier(me.techs, sim.industry.techs)} color={COLORS[sim.me.id]} /></div>
      <div className="books"><div><span>Gross sales</span><b>{money(b.sales)}</b></div><div><span>Gross costs</span><b>{money(gross)}</b></div>
        {([['Manufacturing', b.making], ['Research', b.research], ['Marketing', b.marketing], ['Maintenance', b.upkeep], ['Storage', b.other]] as const).map(([n, v]) => <div key={n} className="sub"><span>{n}</span><b>{money(v)}</b></div>)}
        <div className="total"><span>Bottom line, per week</span><b className={line < 0 ? 'bad' : 'good'}>{line < 0 ? 'Loss of ' : 'Profit of '}{money(Math.abs(line))}</b></div></div>
    </div>
    <h4>Your {sim.industry.product.toLowerCase()} against the market</h4><Qualities co={me} />
    <div className="table-wrap flat"><table><thead><tr><th>Product</th><th className="num">Material cost</th><th className="num">Build time</th><th className="num">Price</th><th className="num">Inventory</th><th className="num">Production</th><th className="num">Demand</th></tr></thead>
      <tbody><tr><td>{sim.industry.product}{sim.s.industry === 'drinks' && <span className="dim"> (pallet)</span>}</td><td className="num">{money(cost)}</td><td className="num">{hours.toFixed(hours < 10 ? 1 : 0)} hrs</td><td className="num">{money(me.price)}</td><td className="num">{num(me.inventory)}</td><td className="num">{qty(made)}/wk</td><td className={'num ' + (me.demand > made * 1.1 && me.inventory < me.demand * 2 ? 'bad' : '')}>{qty(me.demand)}/wk</td></tr></tbody></table></div>
    <form className="price" onSubmit={e => { e.preventDefault(); set(Number(text)); }}>
      <label htmlFor="price">Set price</label><input id="price" inputMode="numeric" value={typing ? text : String(me.price)} onChange={e => { setTyping(true); setText(e.target.value.replace(/[^\d]/g, '')); }} />
      <button className="btn primary">Update price</button>{[-10, -3, 3, 10].map(p => <button key={p} type="button" className="btn" onClick={() => set(me.price * (1 + p / 100))}>{p > 0 ? '+' : '−'}{Math.abs(p)}%</button>)}
      <p className="dim">At {money(value)}: demand about {qty(demand)}/wk, margin on materials {money(value - cost)} each. Your factories can build at most {qty(full)}/wk.</p></form>
    <div className="shop"><h4>Workers in {sim.regions[site.region].name}</h4>{site.b.factory.level ? <><Slider value={site.b.factory.staff} max={sim.maxStaff(site, 'factory')} label="Workers" onChange={n => act(['hire', site.id, 'factory', n], 'type')} /><b>{site.b.factory.staff} / {sim.maxStaff(site, 'factory')}</b>
      <button className="btn" data-tip="Hires or fires at all your factories until production equals demand" onClick={() => { const part = full ? Math.min(1, (me.demand * 1.03) / full) : 0; act(sim.sites(me.id).map((x): Command => ['hire', x.id, 'factory', Math.ceil(sim.maxStaff(x, 'factory') * part)]), 'toggle'); }}>Match demand</button></> : <button className="btn" onClick={() => go('site')}>No factory here. Go to the site</button>}</div>
  </Frame>;
}

// ---------- marketing ----------

function MarketingScreen() {
  const { sim, act, setUnits, select, go } = useGame(), me = sim.me, [kind, setKind] = useState<CampaignKind>('print'), [attr, setAttr] = useState(0), foes = sim.alive.filter(c => c !== sim.me), [foe, setFoe] = useState(foes[0]?.id ?? 1);
  const t = CAMPAIGNS[kind], level = sim.marketingLevel(me), p = sim.mPoints(me), focus = t.negative ? (foes.some(f => f.id === foe) ? foe : foes[0]?.id ?? -1) : attr;
  return <Frame title="Marketing" icon="marketing" className="wide" points={`${num(p.total)} points`}>
    <div className="site-grid"><div>
      <div className="two">
        <div className="pick" role="radiogroup" aria-label="Kind of campaign">{(Object.keys(CAMPAIGNS) as CampaignKind[]).map(k => <button key={k} role="radio" aria-checked={k === kind} className={'row' + (k === kind ? ' active' : '')} onClick={() => setKind(k)}><Icon n={CAMPAIGNS[k].medium} /><span className="row-label">{CAMPAIGNS[k].name}</span>{CAMPAIGNS[k].level > level && <Icon n="lock" />}</button>)}</div>
        <div className="about"><p>{t.text}</p><dl><dt>Cost</dt><dd>{money(t.cost)}</dd><dt>Preparation</dt><dd>{t.weeks} weeks</dd><dt>{t.negative ? 'Image of the rival' : 'Chosen quality looks'}</dt><dd>{t.negative ? '−' : '+'}{pct(t.effect)}</dd><dt>Ties up</dt><dd>{t.points} points</dd></dl></div>
        <div className="pick" role="radiogroup" aria-label="Focus"><h4>{t.negative ? 'Target' : 'Focus on'}</h4>{t.negative ? foes.map(c => <button key={c.id} role="radio" aria-checked={focus === c.id} className={'row' + (focus === c.id ? ' active' : '')} onClick={() => setFoe(c.id)}><Chip c={c} /><span className="row-label">{c.name}</span></button>)
          : sim.industry.attrs.map((a, k) => <button key={a} role="radio" aria-checked={k === attr} className={'row' + (k === attr ? ' active' : '')} onClick={() => setAttr(k)}><span className="row-label">{a}</span><small className="dim">{grade(sim.attrs(me)[k], foes.map(f => sim.attrs(f)[k]))}</small></button>)}</div>
        <div className="pick"><h4>Running campaigns</h4>
          {me.making.map((m, i) => <div key={i} className="row"><Icon n={CAMPAIGNS[m.kind].medium} /><span className="row-label">{CAMPAIGNS[m.kind].name}<small>In preparation, {m.left} weeks</small></span><Bar v={1 - m.left / m.total} tone="warn" /></div>)}
          {sim.camps(sim.me.id).map(u => { const c = CAMPAIGNS[u.camp!.kind]; return <div key={u.id} className="row"><button className="row-label" data-tip="Show on the map" onClick={() => { go('world'); setUnits([u.id]); select(u.at, true); }}><Icon n={c.medium} />{sim.regions[u.at].name}<small>{c.negative ? `Against ${sim.s.cos[u.camp!.focus].name}` : sim.industry.attrs[u.camp!.focus]}{sim.moving(u) ? ', on its way' : ''}</small></button><button className="btn small" onClick={() => act(['endCampaign', u.id], 'remove')}>End</button></div>; })}
          {!me.making.length && !sim.camps(sim.me.id).length && <p className="dim">None yet. Finished campaigns appear at your site; then send them to a region.</p>}</div>
      </div>
      <div className="create"><div><small>Free marketing points {num(Math.max(0, p.free))} of {num(p.total)}</small><Bar v={p.total ? p.free / p.total : 0} tone="warn" /></div>
        <button className="btn primary" disabled={level < t.level || p.free < t.points || me.cash < t.cost || focus < 0 || me.making.length >= B.maxCampaigns} onClick={() => act(['campaign', kind, focus], 'buy')}>Create campaign for {money(t.cost)}</button>
        {level < t.level ? <small className="dim">Needs a {BUILDINGS.marketing.levels[t.level - 1].name}</small> : p.free < t.points ? <small className="dim">Hire more marketers</small> : null}</div>
    </div><BuildingPanel kind="marketing" /></div></Frame>;
}

// ---------- research ----------

export function techEffects(t: Tech, attrs: readonly string[]) {
  return [...Object.entries(t.attr ?? {}).map(([k, v]) => `${v! < 0 ? 'Lowers' : 'Increases'} ${attrs[+k].toLowerCase()} by ${pct(Math.abs(v!))}`), ...(t.cost ? [`Material cost ${pct(t.cost)}`] : []), ...(t.hours ? [`Build time ${pct(t.hours)}`] : [])];
}
function ResearchScreen() {
  const { sim, act, go } = useGame(), me = sim.me, e = sim.ePoints(me), open = sim.industry.techs.filter(t => sim.techState(me, t.id) === 'open'), [id, setId] = useState(''), [all, setAll] = useState(false);
  const t = sim.industry.techs.find(x => x.id === id) ?? open[0] ?? sim.industry.techs[0], state = sim.techState(me, t.id), list = all ? sim.industry.techs : open, { cost, hours } = sim.unit(me), foes = sim.alive.filter(c => c !== sim.me).map(c => sim.unit(c));
  const wish = useMemo(() => { const w = [0, 0, 0, 0, 0]; sim.regions.forEach((_, r) => { if (me.known[r]) sim.s.lands[r].desires.forEach((d, k) => (w[k] += d * sim.s.lands[r].size)); }); const s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); }, [me.known.filter(Boolean).length, sim]);
  const weeks = (x: string) => { const w = sim.techWeeks(me, x); return Number.isFinite(w) ? `${Math.ceil(w)} weeks` : 'no engineers'; }, left = me.queue[0] ? TIER_WORK[sim.tech(me.queue[0]).tier] - me.progress : 0;
  return <Frame title="Research" icon="research" points={`${num(e)} engineering points`}>
    {!e && <div className="callout"><Icon n="research" /><span>You need engineers. Build an Engineering Lab at a site and hire staff.</span><button className="btn primary" onClick={() => go('site')}>Go to the site</button></div>}
    <div className="two">
      <div className="product-box"><Product id={sim.s.industry} tier={bestTier(me.techs, sim.industry.techs)} color={COLORS[sim.me.id]} /></div>
      <div className="about tech"><h2>{t.name}{state !== 'done' && <small> {weeks(t.id)}</small>}</h2><p>{t.text}</p><ul>{techEffects(t, sim.industry.attrs).map(x => <li key={x}>{x}</li>)}</ul>
        {state === 'locked' && <p className="dim">Needs {t.needs!.filter(n => !me.techs.includes(n)).map(n => sim.tech(n).name).join(' and ')}</p>}
        <button className="btn primary" disabled={state !== 'open' || me.queue.length >= B.maxQueue} onClick={() => act(['research', t.id], 'research')}>{state === 'done' ? 'Developed' : state === 'queued' ? 'In the queue' : me.queue.length >= B.maxQueue ? 'Queue is full' : 'Add to queue'}</button></div>
      <div className="pick tall"><h4>Technologies<span className="seg mini"><button className={all ? '' : 'on'} onClick={() => setAll(false)}>Available</button><button className={all ? 'on' : ''} onClick={() => setAll(true)}>All</button></span></h4>
        <div className="scroll">{list.map(x => { const s = sim.techState(me, x.id); return <button key={x.id} className={`row ${s}` + (x === t ? ' active' : '')} onClick={() => setId(x.id)} onDoubleClick={() => act(['research', x.id], 'research')}><i className="tier" data-tip={`Generation ${x.tier}`}>{x.tier}</i><span className="row-label">{x.name}</span>{s === 'done' ? <Icon n="check" /> : s === 'locked' ? <Icon n="lock" /> : <small className="dim">{Number.isFinite(sim.techWeeks(me, x.id)) ? `${Math.ceil(sim.techWeeks(me, x.id))} wk` : ''}</small>}</button>; })}{!list.length && <p className="dim">Nothing left to develop</p>}</div></div>
      <div className="pick tall"><h4>Queue</h4>{Array.from({ length: B.maxQueue }, (_, i) => { const q = me.queue[i]; return q ? <div key={q} className="row"><span className="row-label">{sim.tech(q).name}<small>{i ? weeks(q) : e ? `${Math.ceil(left / e)} weeks left` : 'Waiting for engineers'}</small></span>{!i && <Bar v={me.progress / TIER_WORK[sim.tech(q).tier]} tone="ok" />}<button className="icon" aria-label={`Remove ${sim.tech(q).name}`} onClick={() => act(['unqueue', q], 'remove')}><Icon n="close" /></button></div> : <div key={i} className="row slot">Empty</div>; })}
        {me.queue.length > 0 && <button className="btn small" onClick={() => act([...me.queue].reverse().map((id): Command => ['unqueue', id]), 'remove')}>Empty queue</button>}</div>
    </div>
    <h4>{sim.industry.product}: <span className="dim">build time {hours.toFixed(hours < 10 ? 1 : 0)} hrs ({foes.length ? grade(1 / hours, foes.map(f => 1 / f.hours)) : 'A'}), material cost {money(cost)} ({foes.length ? grade(1 / cost, foes.map(f => 1 / f.cost)) : 'A'})</span></h4>
    <Qualities co={me} />
    <p className="dim">In the regions you know, people look for {sim.industry.attrs.map((a, k) => ({ a, v: wish[k] })).sort((x, y) => y.v - x.v).slice(0, 3).map(x => `${x.a.toLowerCase()} (${pct(x.v)})`).join(', ')}.</p>
  </Frame>;
}

// ---------- statistics ----------

const CHARTS = { share: { name: 'Market share', level: 1, f: pct, get: (s: Sample) => s.share }, revenue: { name: 'Weekly revenue', level: 2, f: money, get: (s: Sample) => s.revenue }, cash: { name: 'Cash', level: 2, f: money, get: (s: Sample) => s.cash } };
function StatsScreen() {
  const { sim, go } = useGame(), [id, setId] = useState<keyof typeof CHARTS>('share'), [span, setSpan] = useState(0), level = Math.max(0, ...sim.sites(sim.me.id).map(x => x.b.intel.level)), c = CHARTS[id], me = sim.me;
  const cos = sim.s.cos.filter(x => x.id === 0 || level >= c.level), hist = span ? sim.s.hist.filter(h => h.week > sim.week - span * 52) : sim.s.hist;
  return <Frame title="Statistics" icon="stats">
    <div className="filters"><div className="seg" role="tablist">{(Object.keys(CHARTS) as (keyof typeof CHARTS)[]).map(k => <button key={k} role="tab" aria-selected={k === id} className={k === id ? 'on' : ''} onClick={() => setId(k)}>{CHARTS[k].name}</button>)}</div><div className="seg">{[1, 5, 0].map(y => <button key={y} className={span === y ? 'on' : ''} onClick={() => setSpan(y)}>{y ? `${y} year${y > 1 ? 's' : ''}` : 'All'}</button>)}</div></div>
    {level < c.level && <div className="callout"><Icon n="lock" /><span>Rivals are hidden. A{c.level > 1 ? 'n Intelligence Bureau' : 'n Intelligence Desk'} at one of your sites shows them.</span><button className="btn" onClick={() => go('site')}>Go to the site</button></div>}
    <LineChart hist={hist} get={c.get} f={c.f} cos={cos.map(x => ({ id: x.id, name: x.name }))} />
    <h4>Companies</h4><div className="table-wrap flat"><table><thead><tr><th>Company</th><th className="num">Share</th><th className="num">Regions led</th><th className="num">Price</th><th className="num">Executives</th><th className="num">Cash</th><th className="num">Technologies</th></tr></thead><tbody>
      {[...sim.s.cos].sort((a, b) => sim.share(b) - sim.share(a)).map(x => { const own = x === me, see = (l: number, v: string) => (own || level >= l ? v : '?'); return <tr key={x.id} className={x.alive ? '' : 'dim'}><td><Chip c={x} />{x.name}{!x.alive && ' (bankrupt)'}</td><td className="num">{x.alive ? pct(sim.share(x)) : '–'}</td><td className="num">{x.led.filter(Boolean).length}</td><td className="num">{money(x.price)}</td><td className="num">{see(1, String(sim.execs(x.id).length))}</td><td className="num">{see(2, money(x.cash))}</td><td className="num">{see(3, `${x.techs.length} of ${sim.industry.techs.length}`)}</td></tr>; })}</tbody></table></div>
    {level >= 3 && <><h4>Products</h4><div className="two">{sim.alive.map(x => <div key={x.id} className="about"><b><Chip c={x} />{x.name}</b><Qualities co={x} /></div>)}</div></>}
  </Frame>;
}
function LineChart({ hist, get, f, cos }: { hist: Sample[]; get(s: Sample): number[]; f(v: number): string; cos: { id: number; name: string }[] }) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(640), [at, setAt] = useState<number | null>(null), H = 230, L = 56, R = 12, T = 10, BM = 24;
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(300, e.contentRect.width))); o.observe(box.current!); return () => o.disconnect(); }, []);
  if (hist.length < 2) return <div ref={box} className="chart empty">The graph starts after a few weeks</div>;
  const vals = hist.flatMap(h => cos.map(c => get(h)[c.id])), raw = Math.max(...vals, 1e-9), step = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(raw / 4))).find(s => s * 4 >= raw) ?? raw / 4, max = step * 4, min = Math.min(0, ...vals);
  const x = (i: number) => L + (i / (hist.length - 1)) * (W - L - R), y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - BM), i = at === null ? null : Math.min(hist.length - 1, at);
  const years = hist.map((h, k) => ({ k, y: Math.floor(h.week / 52) + 1 })).filter((h, k, a) => k > 0 && h.y !== a[k - 1].y), skip = Math.ceil(years.length / 8);
  return <div ref={box} className="chart">
    <div className="graph-legend">{cos.map(c => <span key={c.id}><i style={{ background: COLORS[c.id] }} />{c.name} <b>{f(get(hist[i ?? hist.length - 1])[c.id])}</b></span>)}{i !== null && <span className="dim">Year {Math.floor(hist[i].week / 52) + 1}, week {(hist[i].week % 52) + 1}</span>}</div>
    <svg width={W} height={H} role="img" aria-label="Line graph over time" onPointerMove={e => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.round(Math.max(0, Math.min(1, (e.clientX - b.left - L) / (W - L - R))) * (hist.length - 1))); }} onPointerLeave={() => setAt(null)}>
      {[0, 1, 2, 3, 4].map(k => <g key={k}><line className="grid" x1={L} x2={W - R} y1={y(step * k)} y2={y(step * k)} /><text x={L - 8} y={y(step * k) + 4} textAnchor="end">{f(step * k)}</text></g>)}
      {years.filter((_, k) => k % skip === 0).map(t => <text key={t.k} x={x(t.k)} y={H - 7} textAnchor="middle">Yr {t.y}</text>)}
      {[...cos].reverse().map(c => <path key={c.id} d={hist.map((h, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(get(h)[c.id]).toFixed(1)}`).join('')} stroke={COLORS[c.id]} />)}
      {i !== null && <><line className="cross" x1={x(i)} x2={x(i)} y1={T} y2={H - BM} />{cos.map(c => <circle key={c.id} cx={x(i)} cy={y(get(hist[i])[c.id])} r="4" fill={COLORS[c.id]} />)}</>}
    </svg></div>;
}
