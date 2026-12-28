// What the map shows: colours per region for each view of the original's button column, and the markers.
import { COLORS, CAMPAIGNS, RESOURCES, TRAITS } from '../sim/data';
import type { Sim } from '../sim/sim';
import type { MapView } from '../globe/Globe';
import { monogram, type Mode } from './ctx';
import { iconHtml, type IconName } from './icons';

export const MODES: { id: Mode; name: string; icon: IconName; text: string; low: string; high: string }[] = [
  { id: 'leaders', name: 'Region Leaders', icon: 'leaders', text: 'Who sold the most in each region over the past 52 weeks', low: '', high: '' },
  { id: 'presence', name: 'Sales Presence', icon: 'presence', text: 'Share of the shops that carry your product. Executives and sales offices raise it', low: 'No shops', high: 'Every shop' },
  { id: 'wealth', name: 'Wealth', icon: 'wealth', text: 'How much people can spend. Rich regions accept higher prices', low: 'Poor', high: 'Rich' },
  { id: 'economy', name: 'Market Size', icon: 'economy', text: 'How many products a region can buy', low: 'Small', high: 'Large' },
  { id: 'share', name: 'Market Share', icon: 'share', text: 'Your part of the sales in each region', low: '0%', high: '100%' },
  { id: 'bonus', name: 'Sales Bonus', icon: 'bonus', text: 'Extra sales from neighbouring regions you lead and from your own sites', low: 'None', high: '+35%' },
  { id: 'desires', name: 'Regional Desires', icon: 'desires', text: 'What people want in a product', low: 'Do not care', high: 'Care a lot' },
  { id: 'suitability', name: 'Site Suitability', icon: 'hardhat', text: 'How good a region is for a site of your own', low: 'Bad', high: 'Good' },
];
// One hue from dark to light for amounts; two hues around grey for good and bad
const RAMP: Record<Mode, string[]> = { leaders: [], presence: ['#0e3d7e', '#338ced', '#cce3fd'], share: ['#0e3d7e', '#338ced', '#cce3fd'], wealth: ['#4a3200', '#c98a0a', '#ffe9b0'], economy: ['#07402f', '#0fa078', '#c4f5e4'], bonus: ['#35246e', '#8f7be8', '#e4defc'], desires: ['#5e1236', '#dd4f8b', '#ffd9e7'], suitability: ['#d9622b', '#5f6b7a', '#3f9af0'] };
const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
export const ramp = (m: Mode, v: number) => { const [a, b, c] = RAMP[m], t = Math.max(0, Math.min(1, v)); return t < 0.5 ? mix(a, b, t * 2) : mix(b, c, t * 2 - 1); };
export const gradient = (m: Mode) => `linear-gradient(90deg, ${RAMP[m].join()})`;
export const subs = (sim: Sim, m: Mode): readonly string[] => (m === 'desires' ? sim.industry.attrs : m === 'suitability' ? TRAITS : []);

export function regionValue(sim: Sim, m: Mode, sub: number, r: number): number {
  const me = sim.me, l = sim.s.lands[r];
  switch (m) {
    case 'presence': return sim.presence(me, r);
    case 'wealth': return sim.regions[r].wealth;
    case 'economy': return Math.sqrt((l.size * l.economy) / 3.2);
    case 'share': return sim.regionShare(me, r);
    case 'bonus': return (sim.bonus(me, r) - 1) / 0.35;
    case 'desires': return (l.desires[sub] - 0.08) / 0.42;
    case 'suitability': return (l.traits[sub] + 1) / 2;
    default: return 0;
  }
}

const rep = (id: number) => `<canvas width="96" height="96" data-rep="${id}" aria-hidden="true"></canvas>`;

export function mapView(sim: Sim, mode: Mode, sub: number, sel: number, units: number[], quip: { unit: number; text: string } | null): MapView {
  const me = sim.me, known = me.known, seen = (r: number) => known[r];
  const fills = sim.regions.map((_, r) => {
    if (!seen(r)) return null;
    if (mode !== 'leaders') return { color: ramp(mode, regionValue(sim, mode, sub, r)), alpha: 0.8 };
    const l = sim.leader(r);
    return l < 0 ? null : { color: COLORS[l], alpha: 0.68 };
  });
  const markers = new Map<number, string>(), day = sim.day;
  sim.regions.forEach((reg, r) => {
    if (!seen(r)) { const look = me.looking.find(l => l.r === r); if (look) markers.set(r, `<span class="m-look">${iconHtml('search')}${look.left} wk</span>`); return; }
    const l = sim.leader(r), k = sim.s.lands[r].resource, here = sim.s.units.filter(u => u.at === r && u.arrive <= day), sites = sim.s.sites.filter(x => x.region === r);
    let row = '';
    for (const x of sites) row += `<button class="m-site${x.co === me.id ? ' own' : ''}" style="--c:${COLORS[x.co]}" data-site="${x.id}" data-tip="Site of ${esc(sim.s.cos[x.co].name)}${x.opens ? `, ready in ${x.opens} weeks` : ''}">${iconHtml('site')}</button>`;
    for (const u of here.filter(u => u.co === me.id)) {
      const c = u.camp && CAMPAIGNS[u.camp.kind], say = quip?.unit === u.id ? `<em class="say">${quip.text}</em>` : '';
      row += `<button class="m-unit own${units.includes(u.id) ? ' on' : ''}${c?.negative ? ' neg' : ''}" style="--c:${COLORS[me.id]}" data-unit="${u.id}" data-tip="${c ? `${c.name}: ${esc(c.negative ? 'against ' + sim.s.cos[u.camp!.focus].name : sim.industry.attrs[u.camp!.focus])}` : 'Sales executive'}\nClick to select, then right-click a region">${c ? iconHtml(c.medium) : rep(u.id)}${say}</button>`;
    }
    for (const co of sim.alive.filter(c => c !== me)) for (const camp of [false, true]) {
      const n = here.filter(u => u.co === co.id && !!u.camp === camp).length;
      if (n) row += `<span class="m-unit" style="--c:${COLORS[co.id]}" data-tip="${esc(co.name)}: ${n} ${camp ? 'campaign' : 'sales executive'}${n > 1 ? 's' : ''}">${camp ? iconHtml('tv') : rep(co.id + r)}${n > 1 ? `<b>${n}</b>` : ''}</span>`;
    }
    const res = k >= 0 ? `<span class="res r${k}" data-tip="${RESOURCES[k].name}: lead this region at the end of the year for 1 point">${iconHtml(RESOURCES[k].icon)}</span>` : '';
    markers.set(r, `<div class="m-top">${res}${l >= 0 ? `<span class="mono" style="background:${COLORS[l]}">${esc(monogram(sim.s.cos[l]))}</span>` : ''}<span class="m-name">${reg.name}</span></div>${row ? `<div class="m-row">${row}</div>` : ''}`);
  });
  const flights = sim.s.units.filter(u => u.arrive > day && (u.co === me.id || known[u.at] || known[u.from])).map(u => ({ id: u.id, from: u.from, to: u.at, leave: u.leave, arrive: u.arrive, color: COLORS[u.co] }));
  const gains = sim.shareGains.filter(g => seen(g.from) && seen(g.to) && sim.s.cos[g.co].alive).map(g => ({ ...g, color: COLORS[g.co] }));
  return { fills, known, sel, markers, flights, gains };
}
/** Company names are typed by the player and end up in HTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
