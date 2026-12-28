import { useRef, type ReactNode } from 'react';
import { COLORS, RESOURCES, type Card } from '../sim/data';
import type { Company } from '../sim/sim';
import { grade, monogram, useGame } from './ctx';
import { Icon, type IconName } from './icons';

export function Donut({ parts, size = 46 }: { parts: { value: number; color: string }[]; size?: number }) {
  const all = parts.reduce((n, p) => n + p.value, 0);
  let at = 0;
  return <svg width={size} height={size} viewBox="0 0 42 42" aria-hidden className="donut">
    <circle cx="21" cy="21" r="15.915" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="9" />
    {all > 0 && parts.filter(p => p.value > 0).map((p, i, l) => { const v = (p.value / all) * 100, gap = l.length > 1 ? Math.min(1.500, v / 3) : 0, from = at; at += v; return <circle key={i} cx="21" cy="21" r="15.915" fill="none" stroke={p.color} strokeWidth="9" strokeDasharray={`${v - gap} ${100 - v + gap}`} strokeDashoffset={25 - from} />; })}
  </svg>;
}
export const Chip = ({ c }: { c: Company }) => <span className="mono" style={{ background: COLORS[c.id] }}>{monogram(c)}</span>;
export const Bar = ({ v, tone = '', tip }: { v: number; tone?: string; tip?: string }) => <span className={'pbar ' + tone} data-tip={tip}><i style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /></span>;
/** Bar from the middle: suitability -1..1. */
export const Split = ({ v }: { v: number }) => <span className="split-bar"><i className={v < 0 ? 'neg' : ''} style={v < 0 ? { right: '50%', width: `${-v * 50}%` } : { left: '50%', width: `${v * 50}%` }} /></span>;

export function Slider({ value, max, onChange, label }: { value: number; max: number; onChange(n: number): void; label: string }) {
  const hold = useRef(0);
  const step = (d: number) => onChange(Math.max(0, Math.min(max, value + d)));
  const press = (d: number) => { step(d); let v = value + d; hold.current = window.setInterval(() => { v += d * 3; onChange(Math.max(0, Math.min(max, v))); }, 120); };
  const stop = () => clearInterval(hold.current);
  return <div className="slider">
    <button className="btn sym" aria-label={`Fewer ${label}`} onPointerDown={() => press(-1)} onPointerUp={stop} onPointerLeave={stop} onKeyDown={e => { if (e.key === 'Enter') step(-1); }}>−</button>
    <input type="range" min={0} max={max} value={value} aria-label={label} onChange={e => onChange(+e.target.value)} style={{ ['--v' as string]: `${max ? (value / max) * 100 : 0}%` }} />
    <button className="btn sym" aria-label={`More ${label}`} onPointerDown={() => press(1)} onPointerUp={stop} onPointerLeave={stop} onKeyDown={e => { if (e.key === 'Enter') step(1); }}>+</button>
  </div>;
}

/** Qualities of a product: grade against the rivals and length against the best. */
export function Qualities({ co, seen }: { co: Company; seen?: { mine: number[]; all: number[][] } }) {
  const { sim } = useGame(), mine = seen?.mine ?? sim.attrs(co), all = seen?.all ?? sim.alive.filter(c => c !== co).map(c => sim.attrs(c)), most = Math.max(...mine, ...all.flat());
  return <div className="quals">{sim.industry.attrs.map((a, k) => { const g = grade(mine[k], all.map(x => x[k])); return <div key={a} data-tip={`${a}: ${mine[k].toFixed(1)}, best on the market ${Math.max(mine[k], ...all.map(x => x[k])).toFixed(1)}`}>
    <span>{a}</span><b className={g[0] === 'A' ? 'good' : g === 'C' || g === 'D' ? 'bad' : ''}>{g}</b><Bar v={mine[k] / most} tone={g[0] === 'A' ? 'ok' : g === 'C' || g === 'D' ? 'bad' : ''} /></div>; })}</div>;
}
export const CostPips = ({ card, have }: { card: Card; have: number[] }) => <div className="pips">{card.cost.flatMap((n, k) => Array.from({ length: n }, (_, i) => <span key={`${k}${i}`} className={`res r${k}` + (have[k] > i ? '' : ' no')} data-tip={`${RESOURCES[k].name}${have[k] > i ? '' : ': you lack this point'}`}><Icon n={RESOURCES[k].icon} /></span>))}</div>;

export function Modal({ title, onClose, wide, children, icon }: { title: string; onClose?(): void; wide?: boolean; children: ReactNode; icon?: IconName }) {
  return <div className="modal-bg" onClick={e => { if (e.target === e.currentTarget) onClose?.(); }}>
    <div className={'glass modal' + (wide ? '' : ' narrow')} role="dialog" aria-label={title}>
      <div className="card-head"><h2>{icon && <Icon n={icon} />}{title}</h2>{onClose && <button className="icon" aria-label="Close" onClick={onClose}><Icon n="close" /></button>}</div>
      {children}
    </div>
  </div>;
}
