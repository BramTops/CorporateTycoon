import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Globe, type GlobeCallbacks } from '../globe/Globe';
import { loadWorld, type WorldAssets } from '../globe/world/ground';
import { INDUSTRIES, money, num, pct } from '../sim/data';
import { Sim, type Command, type Region, type Setup, type State } from '../sim/sim';
import { Online } from '../net/online';
import { DAYS_PER_SEC } from '../net/room';
import { dateText, GameCtx, useGame, type Ctx, type Dialog, type Mode, type Screen } from './ctx';
import { CardDialog, GameOver, Help, NewGame, Options, QUIET_KEY, RegionDialog, ReportDialog, Title, type MapSettings } from './dialogs';
import { Console, Hand, MapModes, News, SPEEDS, TopBar } from './hud';
import { esc, mapView } from './maps';
import { lastRoom, Lobby, playerKey, readSeat, START_RULES, Together } from './lobby';
import { ScreenView } from './screens';
import { play, type SoundName } from './sound';

const UI_REFRESH_MS = 200;
const AUTOSAVE_MS = 30_000; // also when the tab is hidden or closed
const SAVE_KEY = 'tycoon.save', MAP_KEY = 'tycoon.map';
const SCREENS: Screen[] = ['world', 'site', 'production', 'marketing', 'research', 'stats'];
// The original's staff answers when you select it; these lines are our own
const QUIPS = ['Right away, boss!', 'My bags are packed.', 'They will love it.', 'I skipped lunch for this.', 'Brilliant plan, as always.', 'Is there a bonus in it?', 'I know a guy there.', 'Window seat, please.', 'Consider it sold.'];

const readSave = (): State | null => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'); return s?.v === 2 && s.industry in INDUSTRIES ? s : null; } catch { return null; } };
const readMap = (): MapSettings => { try { return { aa: JSON.parse(localStorage.getItem(MAP_KEY) ?? '{}').aa ?? true }; } catch { return { aa: true }; } };

export function App() {
  const [regions, setRegions] = useState<Region[] | null>(null), [error, setError] = useState('');
  useEffect(() => { fetch('/data/regions.json').then(r => r.json()).then(setRegions, () => setError('Could not load the regions')); }, []);
  return regions ? <Game regions={regions} /> : <div className="loading">{error || 'Loading world…'}</div>;
}

function Game({ regions }: { regions: Region[] }) {
  const [sim, setSim] = useState<Sim | null>(null), [online, setOnline] = useState<Online | null>(null), [setup, setSetup] = useState<'solo' | 'together' | null>(() => (new URLSearchParams(location.search).has('room') ? 'together' : null)), [busy, setBusy] = useState(false), [read, setRead] = useState(0), [saved, setSaved] = useState(readSave);
  const [screen, setScreen] = useState<Screen>('world'), [mode, setMode] = useState<Mode>('leaders'), [sub, setSub] = useState(0);
  const [region, setRegion] = useState(-1), [units, setUnits] = useState<number[]>([]), [siteId, setSite] = useState(-1), [dialog, setDialog] = useState<Dialog>(null);
  const [speed, setSpeed] = useState(1), [version, setVersion] = useState(0), [toast, setToast] = useState(''), [quip, setQuip] = useState<{ unit: number; text: string } | null>(null);
  const [map, setMap] = useState(readMap), [assets, setAssets] = useState<WorldAssets | null>(null), [worldFailed, setWorldFailed] = useState(false);
  const el = useRef<HTMLDivElement>(null), globe = useRef<Globe | null>(null), viewpoint = useRef<Globe['viewpoint'] | null>(null), lastSpeed = useRef(1);
  const ready = !!assets;
  useEffect(() => { (window as unknown as { sim: Sim | null }).sim = sim; }, [sim]); // for the console

  const act = useCallback((cmd: Command | Command[], sound: SoundName = 'click') => {
    const list = (Array.isArray(cmd[0]) ? cmd : cmd.length ? [cmd] : []) as Command[], wrong = list.map(c => (online ? online.command(c) : sim!.run(sim!.viewer, c)))[0];
    if (wrong) { setToast(wrong); play('error'); return false; }
    play(sound); setVersion(v => v + 1); return true;
  }, [sim, online]);
  const save = useCallback(() => { if (!sim || online) return; try { if (sim.s.over) localStorage.removeItem(SAVE_KEY); else localStorage.setItem(SAVE_KEY, JSON.stringify(sim.s)); } catch { setToast('The browser refused to save the game'); } }, [sim, online]);
  const select = useCallback((r: number, fly = false) => { setRegion(r); if (fly && r >= 0) globe.current?.flyToPlace(regions[r].lat, regions[r].lon); }, [regions]);
  const go = useCallback((s: Screen) => { play(s === 'world' ? 'close' : 'open'); setScreen(s); setQuip(null); }, []);
  const pace = useCallback((s: number) => { if (s) lastSpeed.current = s; if (online) online.send({ type: 'speed', v: s }); setSpeed(s); play(s ? 'speed' : 'pause'); }, [online]);
  const start = (s: Sim) => {
    setSim(s); setSetup(null); setRead(s.report?.year ?? 0); setScreen('world'); setMode('leaders'); setSub(0); setUnits([]); setDialog(null); setSpeed(1); lastSpeed.current = 1;
    const home = s.sites(s.me.id)[0]; setSite(home.id); setRegion(home.region); play('start');
  };
  const inRoom = (o: Online) => { setOnline(old => { old?.close(); return o; }); setBusy(false); void o.sync(); };
  const changed = () => setVersion(v => v + 1);
  const makeRoom = () => { setBusy(true); Online.create(regions, playerKey(), { type: 'open', rules: { ...START_RULES, rivals: 2 }, seed: Math.floor(Math.random() * 1e9), seat: readSeat() }, changed).then(inRoom, e => { setBusy(false); setToast(e instanceof SyntaxError ? 'Multiplayer is not available on this server' : e.message); }); };
  const joinRoom = (code: string) => { const o = new Online(regions, code, playerKey(), changed); o.send({ type: 'join', seat: readSeat() }); inRoom(o); };
  const leaveRoom = () => { online?.close(); setOnline(null); history.replaceState(null, '', location.pathname); };
  const menu = () => { save(); if (online) { void online.sync().then(leaveRoom); } setSim(null); setSaved(readSave()); setDialog(null); setSpeed(0); };

  // A room: remember it, follow its clock, and start when the host does
  useEffect(() => {
    if (!online) return;
    if (online.error) { setToast(online.error); if (lastRoom.get() === online.code) lastRoom.set(null); leaveRoom(); return; }
    if (online.company >= 0 && lastRoom.get() !== online.code) { lastRoom.set(online.code); history.replaceState(null, '', `?room=${online.code}`); }
    if (online.room.started && !sim && online.company >= 0) { online.frame(); if (online.sim) { if (online.sim.me.alive || online.sim.s.over) start(online.sim); else { setToast('Your company went bankrupt in this game'); lastRoom.set(null); leaveRoom(); } } }
    else if (online.room.started && online.company < 0 && online.you) { setToast('This game has already started'); leaveRoom(); }
    if (sim && online.room.speed !== speed && !online.pending) { setSpeed(online.room.speed); if (online.room.speed) lastSpeed.current = online.room.speed; }
  });
  useEffect(() => { if (!online) return; const bye = () => online.close(), back = (e: PageTransitionEvent) => { if (e.persisted) location.reload(); }; window.addEventListener('pagehide', bye); window.addEventListener('pageshow', back); return () => { window.removeEventListener('pagehide', bye); window.removeEventListener('pageshow', back); }; }, [online]);

  // The newest props for callbacks that live as long as the globe
  const now = useRef({ sim, units, mode, select, act });
  now.current = { sim, units, mode, select, act };

  useEffect(() => { localStorage.setItem(MAP_KEY, JSON.stringify(map)); }, [map]);
  useEffect(() => { loadWorld().then(setAssets, () => setWorldFailed(true)); }, []);
  useEffect(() => {
    if (!assets) return;
    const cb: GlobeCallbacks = {
      onRegion: r => { if (now.current.sim) { now.current.select(r); setUnits([]); setQuip(null); play('select'); } },
      onEmpty: () => { if (now.current.sim) { setRegion(-1); setUnits([]); setQuip(null); } },
      onSend: r => { const { sim, units, act } = now.current; if (!sim) return; if (!units.length) { setToast('Select an executive or campaign first'); return; } if (act(['move', units, r], 'connect')) setQuip(null); },
      onUnit: (id, add) => {
        const sim = now.current.sim!;
        setUnits(l => (add ? (l.includes(id) ? l.filter(x => x !== id) : [...l, id]) : [id])); setRegion(sim.s.units.find(u => u.id === id)!.at);
        setQuip({ unit: id, text: QUIPS[Math.floor(Math.random() * QUIPS.length)] }); play('grab');
      },
      onSite: id => { const x = now.current.sim!.s.sites.find(s => s.id === id)!; if (x.co === now.current.sim!.viewer) { setSite(id); go('site'); } else now.current.select(x.region); },
      describe: r => {
        const s = now.current.sim; if (!s) return '';
        if (!s.me.known[r]) return `<b>${regions[r].name}</b><br><span>Not investigated yet</span>`;
        const l = s.leader(r);
        return `<b>${regions[r].name}</b><br><span>${l < 0 ? 'No leader yet' : `Led by ${esc(s.s.cos[l].name)}`}</span><br><span>Your share ${pct(s.regionShare(s.me, r))}</span>`;
      },
    };
    const g = new Globe(el.current!, regions, cb, assets, viewpoint.current, map.aa);
    globe.current = g; setVersion(v => v + 1);
    return () => { viewpoint.current = g.viewpoint; g.dispose(); globe.current = null; };
  }, [assets, regions, map.aa, go]);

  // Title scene, then the home region with its neighbours
  const intro = !sim;
  useEffect(() => {
    const g = globe.current; if (!g) return;
    g.setIntro(intro);
    if (sim) { const home = sim.sites(sim.me.id)[0].region; g.frameRegions([home, ...regions[home].near]); }
  }, [intro, sim, map.aa, assets, regions]);
  useEffect(() => { const g = globe.current; if (!g) return; g.paused = screen === 'site'; g.recentre(); }, [screen, map.aa, assets]); // the site covers the whole globe

  const view = useMemo(() => (sim ? mapView(sim, mode, sub, region, units, quip) : { fills: regions.map(() => null), known: regions.map(() => true), sel: -1, markers: new Map<number, string>(), flights: [], gains: [] }), [sim, mode, sub, region, units, quip, version, regions]);
  useEffect(() => { globe.current?.update(view); }, [view, map.aa, assets]);

  const report = !!sim?.report && sim.report.year > read && !localStorage.getItem(QUIET_KEY), over = !!sim && (!!sim.s.over || !sim.me.alive);
  const stopped = !sim || !!dialog && dialog.kind !== 'region' || report || over;
  const running = stopped ? 0 : speed, rate = useRef(running);
  rate.current = running;
  useEffect(() => {
    if (!sim) return;
    let raf = 0, last = performance.now(), part = 0, seen = -1, ui = 0, heard = sim.news.at(-1)?.id ?? 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (online) globe.current?.setClock(online.frame());
      else {
        part += Math.min(0.25, (t - last) / 1000) * DAYS_PER_SEC * rate.current; last = t;
        while (part >= 1) {
          part--; const had = sim.report; sim.tick();
          if (sim.s.over || !sim.me.alive || (sim.report !== had && !localStorage.getItem(QUIET_KEY))) { part = 0; break; }
        }
        globe.current?.setClock(sim.day + part);
      }
      if (sim.version !== seen && t - ui > UI_REFRESH_MS) {
        seen = sim.version; ui = t; setVersion(v => v + 1);
        const fresh = sim.news.filter(n => n.id > heard);
        if (fresh.length) { heard = fresh.at(-1)!.id; play(fresh.some(n => n.tone === 'bad') ? 'warning' : fresh.some(n => n.tone === 'good') ? 'announce' : 'select'); }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim, online]);
  useEffect(() => {
    const id = setInterval(save, AUTOSAVE_MS), hide = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', save);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', save); };
  }, [save]);
  useEffect(() => { if (over) save(); }, [over, save]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 3500); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { if (!quip) return; const id = setTimeout(() => setQuip(null), 2600); return () => clearTimeout(id); }, [quip]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || !sim || over) return;
      const field = (e.target as HTMLElement).matches?.('input:not([type=range]), select, textarea');
      if (e.key === 'Escape') { if (report) return; if (dialog) setDialog(null); else if (screen !== 'world') go('world'); else if (units.length) setUnits([]); else setRegion(-1); return; }
      if (field || dialog || report) return;
      if (e.key === ' ') { e.preventDefault(); pace(speed ? 0 : lastSpeed.current); }
      else if (e.key === '+' || e.key === '=') pace(SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + 1)]);
      else if (e.key === '-') pace(SPEEDS[Math.max(0, SPEEDS.indexOf(speed) - 1)]);
      else if (e.key >= '1' && e.key <= '6') go(SCREENS[+e.key - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const ctx: Ctx | null = sim && {
    sim, screen, go, mode, setMode, sub, setSub, region, select, units, setUnits, dialog, setDialog, act, speed, setSpeed: pace, online, aa: map.aa, closeReport: () => setRead(sim.report?.year ?? 0),
    site: sim.sites(sim.me.id).find(x => x.id === siteId) ?? sim.sites(sim.me.id)[0], setSite,
  };
  return <>
    <div ref={el} className="globe" inert={!!dialog} />
    {!ready && <div className="loading over">{worldFailed ? 'The world could not be loaded. Reload the page to try again' : 'Loading world…'}</div>}
    {!sim && (online ? <Lobby online={online} onLeave={() => { if (!online.room.started) online.send({ type: 'quit' }); void online.sync().then(leaveRoom); lastRoom.set(null); }} />
      : setup === 'solo' ? <NewGame onBack={() => setSetup(null)} onStart={(o: Setup) => start(new Sim(regions, o))} />
      : setup === 'together' ? <Together code={new URLSearchParams(location.search).get('room') ?? ''} busy={busy} onCreate={makeRoom} onJoin={joinRoom} onBack={() => { setSetup(null); history.replaceState(null, '', location.pathname); }} />
      : <Title saved={saved && `${dateText(saved.day)}, ${money(saved.cos[0].cash)}`} onNew={() => setSetup('solo')} onTogether={() => setSetup('together')} onResume={() => { const s = readSave(); if (s) start(new Sim(regions, s)); }} />)}
    {ctx && <GameCtx.Provider value={ctx}>{ctx.site && <>
      <TopBar />{screen !== 'site' && <MapModes />}<News />
      {screen === 'world' && <><Steps /><Hand /></>}
      <ScreenView screen={screen} /><Console globe={globe} /></>}
      {dialog?.kind === 'card' && <CardDialog i={dialog.i} />}
      {dialog?.kind === 'region' && region >= 0 && <RegionDialog />}
      {dialog?.kind === 'help' && <Help onClose={() => setDialog(null)} />}
      {dialog?.kind === 'options' && <Options map={map} setMap={setMap} onFx={() => { globe.current?.applyFx(); globe.current?.update(view); }} onHelp={() => setDialog({ kind: 'help' })} onMenu={menu} />}
      {report && !over && <ReportDialog />}
      {over && <GameOver onMenu={menu} />}
    </GameCtx.Provider>}
    {online && sim && (online.offline || online.drift) && <div className="toast top" role="status">{online.drift ? 'Your browser calculates differently from the others. Please reload' : 'No connection, trying again. You can keep playing'}</div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </>;

}

/** The first year: what to do next. The original never told you. */
function Steps() {
  const { sim: s, select, go } = useGame(), me = s.me, regions = s.regions, [shut, close] = useState(() => sessionStorage.getItem('tycoon.steps') === '1');
  const steps: [string, boolean, () => void][] = [
    ['Investigate a region next to yours', me.known.filter(Boolean).length > 1 || me.looking.length > 0, () => { const home = s.sites(s.me.id)[0].region; select(regions[home].near.find(r => !me.known[r]) ?? home); }],
    ['Hire workers to build products', s.sites(s.me.id).some(x => x.b.factory.staff > 0), () => go('production')],
    ['Build an engineering lab', s.sites(s.me.id).some(x => x.b.lab.level > 0 || x.b.lab.left > 0), () => go('site')],
    ['Develop a first technology', me.techs.length + me.queue.length > 0, () => go('research')],
    ['Build a marketing office', s.sites(s.me.id).some(x => x.b.marketing.level > 0 || x.b.marketing.left > 0), () => go('site')],
    ['Send a campaign to a region', s.camps(s.me.id).length > 0, () => go('marketing')],
  ];
  if (shut || steps.every(x => x[1]) || s.year > 3) return null;
  return <section className="steps pane"><div className="panel-head"><h3>First steps</h3><small className="dim">{num(steps.filter(x => x[1]).length)} of {steps.length}</small><button className="icon" aria-label="Hide first steps" onClick={() => { sessionStorage.setItem('tycoon.steps', '1'); close(true); }}>✕</button></div>
    {steps.map(([t, done, f]) => <button key={t} className={'row' + (done ? ' done' : '')} onClick={f}><i>{done ? '✓' : ''}</i>{t}</button>)}</section>;
}
