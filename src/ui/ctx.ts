import { createContext, useContext } from 'react';
import type { Command, Company, Sim, Site } from '../sim/sim';
import type { Online } from '../net/online';
import type { SoundName } from './sound';

export type Screen = 'world' | 'site' | 'production' | 'marketing' | 'research' | 'stats';
export type Mode = 'leaders' | 'presence' | 'wealth' | 'economy' | 'share' | 'bonus' | 'desires' | 'suitability';
export type Dialog = { kind: 'card'; i: number } | { kind: 'region' } | { kind: 'options' } | { kind: 'help' } | null;

export interface Ctx {
  sim: Sim;
  screen: Screen; go(s: Screen): void;
  mode: Mode; setMode(m: Mode): void; sub: number; setSub(n: number): void; // sub: which quality or trait the map shows
  region: number; select(r: number, fly?: boolean): void;
  units: number[]; setUnits(ids: number[]): void;
  site: Site; setSite(id: number): void;
  dialog: Dialog; setDialog(d: Dialog): void;
  /** Runs commands of your company. False if the first one is refused; the player sees why. */
  act(cmd: Command | Command[], sound?: SoundName): boolean;
  online: Online | null;
  aa: boolean; // smooth edges in the 3D views
  /** Yearly report that was not read yet. */
  closeReport(): void;
  speed: number; setSpeed(s: number): void;
}
export const GameCtx = createContext<Ctx>(null!);
export const useGame = () => useContext(GameCtx);

export const dateText = (day: number) => {
  const d = new Date(Date.UTC(2001, 0, 1 + (day % 364)));
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}, Yr ${Math.floor(day / 364) + 1}`;
};
export const monogram = (c: Company) => c.name.split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();

/** School grade of a value against the average rival: ahead = A, behind = D. */
export function grade(mine: number, others: number[]): string {
  const avg = others.length ? others.reduce((a, b) => a + b, 0) / others.length : mine, r = mine / avg;
  return r > 1.35 ? 'A+' : r > 1.15 ? 'A' : r > 1.03 ? 'B+' : r > 0.92 ? 'B' : r > 0.8 ? 'C' : 'D';
}
