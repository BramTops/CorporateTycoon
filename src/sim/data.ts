// All game content and balance numbers. Tune here. Building and staffing numbers start from the fan-documented tables of
// the original (gameplan.md §3); names, texts and technologies are our own.

export const B = {
  startYearWeeks: 52,
  hoursPerWeek: 40,
  salary: 480, // per employee per week, before cost of living
  specialty: 2, // the chosen specialty works this many times as fast
  regionRevenue: 62_000, // weekly revenue of an average region with every shop supplied, at list price
  growth: 0.035, // yearly growth of what regions buy
  expectation: 0.075, // customers expect this much more of a product every year
  qualityPower: 1.7, pricePower: 2.3, // how strongly customers react to quality and to price
  execReach: [0.42, 0.24, 0.12], // share of shops one sales executive supplies, by distance in regions
  officeReach: [0.4, 0.28, 0.18, 0.1], // same for sales offices; their level is their radius
  adjacency: 0.04, siteBonus: 0.12, // extra sales per neighbouring region led, and near an own site
  brand: 1.22, // marketing specialists: their product looks this much better everywhere; campaigns alone start too late to keep up
  campaignSpill: 0.5, // part of a campaign that reaches the neighbouring regions (own choice: our regions are smaller)
  investigate: 100_000, // per region of distance to the nearest own site
  siteCost: 3_000_000, siteGrowth: 1.7, siteWeeks: 10,
  execRevenue: 4_500_000, execGrowth: 1.42, // yearly revenue for the first extra sales executive, and the factor for each next one
  execDays: 3, kmPerDay: 1100,
  startCards: 2, maxCards: 7,
  maxQueue: 4, maxInvestigations: 3, maxCampaigns: 3, // the original's research queue also held 4
  winFromYear: 5,
  bankruptWeeks: 26,
  carrying: 0.0015, // weekly storage cost of unsold goods, as a share of their material cost
};

/** Share of the yearly revenue of the whole market needed to win, by number of companies left. */
export const winShare = (alive: number) => (alive <= 2 ? 0.65 : alive === 3 ? 0.6 : 0.55);

export type Spec = 'labor' | 'marketing' | 'research';
export const SPECS: Record<Spec, { name: string; text: string }> = {
  labor: { name: 'Manufacturing', text: 'Your workers build twice as fast. Win on price and volume.' },
  marketing: { name: 'Marketing', text: 'Your marketers do twice as much, their campaigns reach further, and people like your brand. Win on image.' },
  research: { name: 'Engineering', text: 'Your engineers develop twice as fast. Win on the better product.' },
};

// Order of the five resources, as everywhere in the state: labour, underworld, government, intelligence, media
export const RESOURCES = [
  { id: 'labor', name: 'Labour', icon: 'hammer' }, { id: 'under', name: 'Underworld', icon: 'dollar' }, { id: 'gov', name: 'Government', icon: 'capitol' },
  { id: 'intel', name: 'Intelligence', icon: 'bulb' }, { id: 'media', name: 'Media', icon: 'dish' },
] as const;

export const TRAITS = ['Labour', 'Research', 'Cost of living', 'Recreation', 'Marketing'] as const; // how suitable a region is for a site

// ---------- buildings ----------

export type BuildingKind = 'sales' | 'factory' | 'lab' | 'marketing' | 'recreation' | 'store' | 'training' | 'intel';
export interface Level { name: string; cost: number; weeks: number; upkeep: number /* per year */; prod?: number; staff?: number; value?: number }
export interface BuildingType { name: string; staff?: string; text: string; levels: Level[] }
const M = 1e6;
export const BUILDINGS: Record<BuildingKind, BuildingType> = {
  sales: { name: 'Sales office', text: 'Supplies the shops around this site. Every level reaches one region further.', levels: [
    { name: 'Office', cost: 0, weeks: 0, upkeep: 0.1 * M, value: 0 },
    { name: 'Sales Office', cost: 2 * M, weeks: 14, upkeep: 0.5 * M, value: 1 }, { name: 'Executive Sales Office', cost: 6 * M, weeks: 14, upkeep: 1 * M, value: 2 }, { name: 'Sales Headquarters', cost: 15 * M, weeks: 14, upkeep: 2 * M, value: 3 }] },
  factory: { name: 'Factory', staff: 'Workers', text: 'Workers build your product. Bigger plants also work more efficiently.', levels: [
    { name: 'Garage', cost: 0.75 * M, weeks: 12, upkeep: 0.3 * M, prod: 1, staff: 70 }, { name: 'Factory', cost: 5 * M, weeks: 20, upkeep: 0.5 * M, prod: 1.15, staff: 150 },
    { name: 'Factory Complex', cost: 20 * M, weeks: 40, upkeep: 1 * M, prod: 1.25, staff: 300 }, { name: 'Manufacturing Plant', cost: 50 * M, weeks: 60, upkeep: 2 * M, prod: 1.35, staff: 500 }, { name: 'Manufacturing Complex', cost: 110 * M, weeks: 80, upkeep: 3 * M, prod: 1.5, staff: 1000 }] },
  lab: { name: 'Engineering', staff: 'Engineers', text: 'Engineers develop technologies that improve your product or make it cheaper.', levels: [
    { name: 'Engineering Lab', cost: 6 * M, weeks: 25, upkeep: 0.3 * M, prod: 1, staff: 50 }, { name: 'Engineering Complex', cost: 20 * M, weeks: 40, upkeep: 1 * M, prod: 1.15, staff: 100 },
    { name: 'Research Center', cost: 60 * M, weeks: 60, upkeep: 2 * M, prod: 1.3, staff: 200 }, { name: 'Advanced Research Center', cost: 130 * M, weeks: 80, upkeep: 5 * M, prod: 1.8, staff: 300 }] },
  marketing: { name: 'Marketing', staff: 'Marketers', text: 'Marketers create campaigns and keep them running. Higher levels unlock stronger media.', levels: [
    { name: 'Marketing Office', cost: 3 * M, weeks: 14, upkeep: 1 * M, prod: 1, staff: 100 }, { name: 'Marketing Research Building', cost: 20 * M, weeks: 20, upkeep: 1.5 * M, prod: 1.15, staff: 175 },
    { name: 'Marketing Center', cost: 50 * M, weeks: 35, upkeep: 2 * M, prod: 1.2, staff: 300 }, { name: 'Marketing Complex', cost: 80 * M, weeks: 35, upkeep: 2.5 * M, prod: 1.3, staff: 450 }] },
  recreation: { name: 'Recreation', text: 'Happy employees work harder. Raises the morale of this site.', levels: [
    { name: 'Recreation Center', cost: 2 * M, weeks: 20, upkeep: 0.5 * M, value: 0.18 }, { name: 'Leisure Park', cost: 6 * M, weeks: 40, upkeep: 1 * M, value: 0.36 }] },
  store: { name: 'Company store', text: 'Employees spend their pay with you: salaries at this site cost 15% less per level.', levels: [
    { name: 'Company Store', cost: 2 * M, weeks: 12, upkeep: 0.1 * M, value: 0.15 }, { name: 'Company Mall', cost: 9 * M, weeks: 24, upkeep: 0.2 * M, value: 0.3 }] },
  training: { name: 'Training', text: 'Everybody at this site works 12% faster per level.', levels: [
    { name: 'Training Center', cost: 4 * M, weeks: 20, upkeep: 0.3 * M, value: 0.12 }, { name: 'Corporate Academy', cost: 16 * M, weeks: 36, upkeep: 0.8 * M, value: 0.24 }] },
  intel: { name: 'Intelligence', text: 'Shows what your rivals are up to in the graphs: first their shares, then their finances, then their products.', levels: [
    { name: 'Intelligence Desk', cost: 1.5 * M, weeks: 10, upkeep: 0.2 * M, value: 1 }, { name: 'Intelligence Bureau', cost: 6 * M, weeks: 20, upkeep: 0.5 * M, value: 2 }, { name: 'Deep Intelligence', cost: 18 * M, weeks: 30, upkeep: 1 * M, value: 3 }] },
};
export const KINDS = Object.keys(BUILDINGS) as BuildingKind[];

// ---------- campaigns ----------

export type CampaignKind = 'print' | 'smear' | 'radio' | 'tour' | 'tv' | 'attack';
export interface CampaignType { name: string; text: string; medium: 'print' | 'radio' | 'tv'; negative: boolean; level: number; cost: number; weeks: number; points: number; effect: number }
export const CAMPAIGNS: Record<CampaignKind, CampaignType> = {
  print: { name: 'Print Advertisement', medium: 'print', negative: false, level: 1, cost: 0.25 * M, weeks: 8, points: 50, effect: 0.5, text: 'Full-page ads that praise one quality of your product.' },
  smear: { name: 'Whisper Campaign', medium: 'print', negative: true, level: 1, cost: 0.5 * M, weeks: 10, points: 80, effect: 0.2, text: 'Leaflets that make people doubt a rival. Nobody signs them.' },
  radio: { name: 'Radio Campaign', medium: 'radio', negative: false, level: 2, cost: 1.5 * M, weeks: 14, points: 130, effect: 1, text: 'A jingle about one quality of your product. It sticks.' },
  tour: { name: 'Talk Show Tour', medium: 'radio', negative: true, level: 2, cost: 3 * M, weeks: 18, points: 220, effect: 0.42, text: 'Worried experts discuss a rival on every channel.' },
  tv: { name: 'TV Campaign', medium: 'tv', negative: false, level: 3, cost: 5 * M, weeks: 24, points: 300, effect: 1.8, text: 'Prime time. One quality of your product becomes a household phrase.' },
  attack: { name: 'TV Attack Campaign', medium: 'tv', negative: true, level: 3, cost: 10 * M, weeks: 32, points: 500, effect: 0.75, text: 'A national broadside. Sales of the targeted rival collapse where it runs.' },
};

// ---------- direct action cards ----------

export type CardTarget = 'none' | 'rival' | 'region';
export interface Card { name: string; text: string; cost: [number, number, number, number, number]; target: CardTarget; money?: number; dirty?: boolean }
export const CARDS: Record<string, Card> = {
  grant: { name: 'Government Grant', target: 'none', cost: [0, 0, 2, 0, 0], text: 'A minister discovers how strategic you are. Receive 2 million plus 6% of your revenue of the past year.' },
  breakthrough: { name: 'Breakthrough', target: 'none', cost: [0, 0, 0, 3, 0], text: 'Somebody spills coffee on the right prototype. Your current research project is finished at once.' },
  survey: { name: 'Satellite Survey', target: 'none', cost: [0, 0, 0, 1, 1], text: 'Orbiting market research. The 8 nearest unknown regions are investigated.' },
  trend: { name: 'Set the Trend', target: 'region', cost: [0, 0, 0, 0, 3], text: 'Taste is made, not found. The region and its neighbours start to value what your product is best at.' },
  fire: { name: 'Unfortunate Fire', target: 'rival', cost: [1, 3, 0, 0, 0], dirty: true, text: 'Very old wiring. The largest factory of a rival loses one level.' },
  sweat: { name: 'Look the Other Way', target: 'none', cost: [1, 2, 0, 0, 0], dirty: true, text: 'Questionable contracts halve your salaries for a year. Morale suffers a little.' },
  cover: { name: 'Magazine Cover', target: 'none', cost: [0, 0, 0, 0, 2], text: 'You, arms crossed, looking visionary. All your qualities look 20% better for a year.' },
  poach: { name: 'Headhunter', target: 'rival', cost: [1, 0, 1, 0, 2], text: 'A corner office does wonders. One sales executive of a rival comes to work for you.' },
  strike: { name: 'Wildcat Strike', target: 'rival', cost: [3, 0, 0, 0, 0], text: 'The factories of a rival stand still for 10 weeks.' },
  tape: { name: 'Red Tape', target: 'rival', cost: [0, 0, 3, 0, 0], text: 'Forms, in triplicate. The research of a rival runs at half speed for a year.' },
  espionage: { name: 'Industrial Espionage', target: 'rival', cost: [0, 2, 0, 2, 0], dirty: true, text: 'The night cleaner has a camera. Copy a technology of a rival that you lack.' },
  audit: { name: 'Tax Audit', target: 'rival', cost: [0, 1, 2, 0, 0], text: 'An anonymous tip costs a rival 15% of its cash.' },
  picnic: { name: 'Company Picnic', target: 'none', cost: [2, 0, 0, 0, 0], text: 'Sack races for everybody. Morale is excellent at all your sites for half a year.' },
  recruit: { name: 'Star Recruit', target: 'none', cost: [2, 0, 0, 0, 1], text: 'A born seller knocks on your door. You get an extra sales executive.' },
  embargo: { name: 'Trade Embargo', target: 'region', cost: [0, 0, 4, 0, 0], text: 'Only one product turns out to meet the new standard: yours. Rivals cannot sell in the region for 26 weeks.' },
  scandal: { name: 'Leaked Memo', target: 'rival', cost: [0, 1, 0, 0, 3], text: '"Safety is a cost centre." The image of a rival drops 25% everywhere for 20 weeks.' },
  buyout: { name: 'Regional Buyout', target: 'region', cost: [0, 2, 1, 0, 2], money: 5 * M, text: 'You buy the dealers of the market leader. Its customers in this region become yours.' },
  supplier: { name: 'Friendly Supplier', target: 'none', cost: [2, 0, 1, 0, 0], text: 'A long lunch pays off. Materials cost 20% less for a year.' },
};
export const CARD_IDS = Object.keys(CARDS);

// ---------- industries ----------

export type IndustryId = 'aircraft' | 'computers' | 'cars' | 'drinks';
export interface Tech { id: string; name: string; tier: number; text: string; needs?: string[]; attr?: Partial<Record<number, number>>; cost?: number; hours?: number }
export interface Industry { name: string; product: string; unit: string; text: string; attrs: [string, string, string, string, string]; price: number; material: number; hours: number; techs: Tech[] }
/** Engineer-weeks of work per tier. */
export const TIER_WORK = [0, 900, 2200, 5500, 14_000, 32_000, 65_000];

/** id, name, tier, needs, effects ([attribute index, %] or 'c' cost / 'h' build time in %), text */
type Row = [string, string, number, string, [number | 'c' | 'h', number][], string];
const techs = (rows: Row[]): Tech[] => rows.map(([id, name, tier, needs, fx, text]) => ({
  id, name, tier, text, needs: needs ? needs.split(' ') : undefined,
  attr: Object.fromEntries(fx.filter(f => typeof f[0] === 'number').map(([a, v]) => [a, v / 100])),
  cost: (fx.find(f => f[0] === 'c')?.[1] ?? 0) / 100, hours: (fx.find(f => f[0] === 'h')?.[1] ?? 0) / 100,
}));

export const INDUSTRIES: Record<IndustryId, Industry> = {
  aircraft: { name: 'Aircraft', product: 'Aircraft', unit: 'aircraft', price: 26_000, material: 9_500, hours: 400, text: 'Few, expensive orders. Technology takes you from canvas to jets.',
    attrs: ['Speed', 'Air superiority', 'Survivability', 'Bombing', 'Prestige'], techs: techs([
      ['jigs', 'Assembly Jigs', 1, '', [['h', -15]], 'Every wing the same length. Finally.'],
      ['stressed', 'Stressed Skin', 1, '', [[0, 20], [2, 25]], 'The skin carries the load, so the plane sheds its wires.'],
      ['guns', 'Synchronised Guns', 1, '', [[1, 45]], 'Firing between the propeller blades instead of through them.'],
      ['racks', 'Bomb Racks', 1, '', [[3, 45]], 'Better than leaning out and letting go.'],
      ['paint', 'Show Paint', 1, '', [[4, 40]], 'Polished cowlings and a stripe. Ministers love a stripe.'],
      ['line', 'Moving Line', 2, 'jigs', [['h', -20], ['c', -5]], 'The aircraft come to the workers.'],
      ['alloy', 'Aluminium Frame', 2, 'stressed', [[0, 25], [2, 35], ['c', -5]], 'Light, strong and termite-proof.'],
      ['super', 'Supercharger', 2, 'stressed', [[0, 50], [1, 15]], 'Thin air is no excuse any more.'],
      ['cannon', 'Wing Cannons', 2, 'guns', [[1, 55]], 'Fewer holes, but much larger ones.'],
      ['sight', 'Gyro Bombsight', 2, 'racks', [[3, 60]], 'Hits the right city. Often the right street.'],
      ['airshow', 'Air Show Team', 2, 'paint', [[4, 55]], 'Nine aircraft, one loop, forty generals watching.'],
      ['tanks', 'Self-sealing Tanks', 3, 'alloy', [[2, 70]], 'Rubber lining that closes behind the bullet.'],
      ['radio', 'Avionics', 3, 'super', [[0, 15], [1, 40], [3, 40]], 'Radios, instruments and a warm place to put them.'],
      ['turboprop', 'Turboprop', 3, 'super', [[0, 60], [3, 25]], 'A turbine that still believes in propellers.'],
      ['press', 'Heavy Presses', 3, 'line', [['h', -20], ['c', -12]], 'One stamp replaces four hundred rivets.'],
      ['jet', 'Jet Engine', 4, 'turboprop', [[0, 120], [1, 45], [4, 40]], 'Everything that came before is now a museum piece.'],
      ['ejector', 'Ejection Seat', 4, 'tanks', [[2, 90], [4, 20]], 'Pilots rate it five stars, once.'],
      ['missiles', 'Guided Missiles', 4, 'radio cannon', [[1, 120]], 'The argument is over before it is in sight.'],
      ['heavy', 'Heavy Bomb Bay', 4, 'sight', [[3, 120]], 'A belly that opens. It opens a lot.'],
      ['delivery', 'White-glove Delivery', 4, 'airshow', [[4, 110]], 'The chairman hands over the keys in person.'],
      ['composite', 'Composites', 5, 'press ejector', [[0, 45], [2, 90], ['c', -18]], 'Baked instead of bolted.'],
      ['afterburner', 'Afterburner', 5, 'jet', [[0, 170], [4, 40]], 'Twice the noise and rather more of the speed.'],
      ['radar', 'Look-down Radar', 5, 'missiles', [[1, 150], [3, 80]], 'Nowhere left to hide, least of all below.'],
      ['robots', 'Robot Riveters', 5, 'press', [['h', -30], ['c', -10]], 'They never ask for a lunch break.'],
      ['stealth', 'Low Observability', 6, 'composite radar', [[1, 130], [2, 260], [4, 90]], 'The sales demonstration is mostly an empty sky.'],
      ['flybywire', 'Fly-by-wire', 6, 'afterburner radar', [[0, 160], [1, 130], [3, 130]], 'The pilot makes suggestions.'],
    ]) },
  computers: { name: 'Computers', product: 'Computer', unit: 'computers', price: 4_200, material: 1_450, hours: 64, text: 'Technology moves fast here. Stand still and you are history.',
    attrs: ['Reliability', 'Aesthetics', 'Ease of use', 'Performance', 'Prestige'], techs: techs([
      ['solder', 'Wave Soldering', 1, '', [['h', -15]], 'A bath of molten tin does a thousand joints at once.'],
      ['cooling', 'Case Fan', 1, '', [[0, 40]], 'It hums, so the rest can keep running.'],
      ['beige', 'Two-tone Case', 1, '', [[1, 45]], 'Beige, and slightly darker beige.'],
      ['menus', 'Text Menus', 1, '', [[2, 45]], 'No more memorising the manual.'],
      ['clock', 'Faster Clock', 1, '', [[3, 45]], 'The same chip, but more nervous.'],
      ['board', 'Single Board', 2, 'solder', [['h', -15], ['c', -10]], 'Six cards become one.'],
      ['ecc', 'Error-checking Memory', 2, 'cooling', [[0, 60]], 'Notices its own mistakes, unlike most users.'],
      ['colour', 'Colour Monitor', 2, 'beige', [[1, 50], [2, 15]], 'Sixteen colours, all of them loud.'],
      ['mouse', 'Mouse', 2, 'menus', [[2, 65]], 'Point at what you mean.'],
      ['disk', 'Hard Disk', 2, 'clock', [[3, 50], [0, 15]], 'More room than anybody will ever need.'],
      ['ads', 'Celebrity Owners', 2, 'beige', [[4, 60]], 'Seen on very expensive desks.'],
      ['windows', 'Graphical Desktop', 3, 'mouse colour', [[2, 90], [1, 30]], 'Folders, bins and a clock, just like the real mess.'],
      ['cache', 'On-chip Cache', 3, 'disk', [[3, 85]], 'The answers it needs most, kept close.'],
      ['jit', 'Just-in-time Parts', 3, 'board', [['h', -20], ['c', -12]], 'The warehouse is a queue of lorries.'],
      ['burnin', 'Burn-in Testing', 3, 'ecc', [[0, 85]], 'It fails at our place, not at yours.'],
      ['laptop', 'Portable Case', 4, 'windows cache', [[1, 110], [4, 60]], 'Fits on a lap. Warms it, too.'],
      ['gpu', 'Graphics Processor', 4, 'cache', [[3, 120], [1, 25]], 'For serious work. Of course.'],
      ['plug', 'Plug and Play', 4, 'windows', [[2, 130], [0, 25]], 'Plug. Most of the time, play.'],
      ['service', 'Next-day Service', 4, 'burnin', [[0, 100], [4, 40]], 'A person arrives with a spare everything.'],
      ['robots', 'Lights-out Assembly', 4, 'jit', [['h', -30], ['c', -10]], 'Nobody there to switch them on.'],
      ['multicore', 'Multi-core', 5, 'gpu', [[3, 190]], 'Several computers in a trench coat.'],
      ['unibody', 'Milled Unibody', 5, 'laptop', [[1, 180], [4, 100]], 'Carved from one block, priced accordingly.'],
      ['cloud', 'Cloud Sync', 5, 'plug', [[2, 160], [0, 90]], 'Your files are elsewhere, and everywhere.'],
      ['soc', 'System on a Chip', 5, 'robots gpu', [['c', -25], [3, 60]], 'The whole board, now fingernail-sized.'],
      ['assistant', 'Digital Assistant', 6, 'cloud multicore', [[2, 260], [4, 160]], 'Does it for you, and apologises.'],
      ['fanless', 'Fanless Design', 6, 'unibody soc', [[0, 230], [1, 160], [3, 100]], 'Silent, cool and impossible to open.'],
    ]) },
  cars: { name: 'Automobiles', product: 'Car', unit: 'cars', price: 13_000, material: 4_700, hours: 200, text: 'A broad market where factories and image weigh the most.',
    attrs: ['Performance', 'Safety', 'Reliability', 'Style', 'Prestige'], techs: techs([
      ['line', 'Assembly Line', 1, '', [['h', -20]], 'The car walks, the worker stands.'],
      ['ohv', 'Overhead Valves', 1, '', [[0, 45]], 'The engine learns to breathe.'],
      ['brakes', 'Four-wheel Brakes', 1, '', [[1, 45]], 'Two were clearly not enough.'],
      ['starter', 'Electric Starter', 1, '', [[2, 45]], 'Retires the crank, and saves some wrists.'],
      ['colours', 'Colour Range', 1, '', [[3, 45]], 'Any colour. Even black.'],
      ['steel', 'Pressed Steel Body', 2, 'line', [['h', -15], ['c', -8], [1, 15]], 'Out goes the wood.'],
      ['v8', 'V8 Engine', 2, 'ohv', [[0, 60], [4, 20]], 'Two more cylinders than reasonable.'],
      ['glass', 'Safety Glass', 2, 'brakes', [[1, 60]], 'Crumbles instead of cuts.'],
      ['filter', 'Oil Filter', 2, 'starter', [[2, 60]], 'Ten times the distance between two swear words.'],
      ['fins', 'Tail Fins', 2, 'colours', [[3, 65]], 'They do nothing, beautifully.'],
      ['chrome', 'Chrome Everything', 2, 'colours', [[4, 60]], 'Visible from the next town.'],
      ['belts', 'Seat Belts', 3, 'glass', [[1, 95]], 'Three points that make one very good point.'],
      ['injection', 'Fuel Injection', 3, 'v8', [[0, 90], [2, 20]], 'Exactly enough fuel, exactly on time.'],
      ['quality', 'Quality Circles', 3, 'filter steel', [[2, 90], ['c', -5]], 'Anybody may stop the line.'],
      ['studio', 'Design Studio', 3, 'fins', [[3, 95], [4, 25]], 'Clay models and black sweaters.'],
      ['platform', 'Shared Platforms', 4, 'quality', [['h', -20], ['c', -18]], 'Five models, one car.'],
      ['turbo', 'Turbocharger', 4, 'injection', [[0, 130]], 'Then a pause. Then everything.'],
      ['airbag', 'Airbags', 4, 'belts', [[1, 135], [4, 20]], 'A firm handshake at the right moment.'],
      ['racing', 'Racing Team', 4, 'chrome injection', [[4, 130], [0, 30]], 'Win on Sunday, sell on Monday.'],
      ['aero', 'Wind Tunnel', 4, 'studio', [[3, 120], [0, 30]], 'The wind has opinions about mirrors.'],
      ['robots', 'Welding Robots', 5, 'platform', [['h', -30], ['c', -8], [2, 50]], 'Sparks all night long.'],
      ['ecu', 'Engine Computer', 5, 'turbo quality', [[0, 120], [2, 130]], 'It knows what you did last autumn.'],
      ['cage', 'Crumple Zones', 5, 'airbag', [[1, 200]], 'The car suffers so you do not have to.'],
      ['luxury', 'Luxury Marque', 5, 'racing aero', [[4, 200], [3, 90]], 'A new badge and a quieter door.'],
      ['electric', 'Electric Drive', 6, 'ecu robots', [[0, 220], [2, 180], [4, 90]], 'No gears, no fumes, no excuse.'],
      ['autopilot', 'Self-driving', 6, 'cage ecu', [[1, 300], [4, 130]], 'It never looks at its phone.'],
    ]) },
  drinks: { name: 'Soft drinks', product: 'Soft drink', unit: 'pallets', price: 520, material: 170, hours: 8, text: 'Cheap to make and all about image. Marketing country.',
    attrs: ['Taste', 'Refreshment', 'Energy', 'Health', 'Prestige'], techs: techs([
      ['bottling', 'Bottling Machine', 1, '', [['h', -20]], 'Fill, cap, next.'],
      ['syrup', 'Secret Syrup', 1, '', [[0, 45]], 'Locked in a safe, next to the other secret syrup.'],
      ['bubbles', 'More Bubbles', 1, '', [[1, 45]], 'Scientifically fizzier.'],
      ['caffeine', 'Caffeine', 1, '', [[2, 45]], 'For meetings, exams and night shifts.'],
      ['juice', 'Real Juice', 1, '', [[3, 45]], 'At least two per cent.'],
      ['glassb', 'Curved Bottle', 1, '', [[4, 45]], 'Recognisable in the dark.'],
      ['cans', 'Aluminium Cans', 2, 'bottling', [['c', -12], [1, 20]], 'Stackable, coolable, kickable.'],
      ['lime', 'Citrus Oils', 2, 'syrup', [[0, 60], [1, 15]], 'A hint of something. Nobody knows what.'],
      ['ice', 'Chilled Displays', 2, 'bubbles', [[1, 65]], 'Cold at the exact moment of weakness.'],
      ['sugar', 'Sugar Rush', 2, 'caffeine', [[2, 65], [3, -10]], 'Straight to the knees.'],
      ['light', 'Light Version', 2, 'juice', [[3, 65]], 'All of the taste. Some of the taste.'],
      ['sponsor', 'Stadium Sponsor', 2, 'glassb', [[4, 65]], 'The goalposts are ours now.'],
      ['blind', 'Blind Tasting', 3, 'lime', [[0, 95]], 'Nine out of ten people in our own canteen.'],
      ['pet', 'Plastic Bottles', 3, 'cans', [['c', -15], ['h', -15]], 'Family size, for one.'],
      ['taurine', 'Energy Formula', 3, 'sugar', [[2, 100]], 'Gives you something. Our lawyers prefer not to say what.'],
      ['vitamin', 'Added Vitamins', 3, 'light', [[3, 95]], 'A to K, most letters covered.'],
      ['festival', 'Summer Festival', 3, 'sponsor ice', [[4, 90], [1, 40]], 'Three days of music and one brand.'],
      ['hub', 'Regional Bottlers', 4, 'pet', [['h', -25], ['c', -12]], 'Ship the syrup, not the water.'],
      ['limited', 'Limited Editions', 4, 'blind', [[0, 130], [4, 50]], 'Winter spice. In summer. While stocks last.'],
      ['slush', 'Slush Machines', 4, 'ice', [[1, 150]], 'A drink with a spoon.'],
      ['shots', 'Energy Shots', 4, 'taurine', [[2, 145]], 'The same, but urgent.'],
      ['organic', 'Organic Line', 4, 'vitamin', [[3, 140], [4, 25]], 'Brown label, higher price.'],
      ['auto', 'Automated Plant', 5, 'hub', [['h', -30], ['c', -15]], 'Two people and a very long conveyor.'],
      ['flavour', 'Flavour Lab', 5, 'limited', [[0, 210]], 'A thousand test tubes that all taste of cherry.'],
      ['icon', 'Cultural Icon', 5, 'festival limited', [[4, 220], [1, 60]], 'There is a museum. With a gift shop.'],
      ['zero', 'Zero Everything', 6, 'organic flavour', [[3, 280], [0, 130], [2, 60]], 'Nothing in it, and it is delicious.'],
    ]) },
};

// ---------- companies ----------

/** Company colours in fixed order, the player first. Neighbours in the list pass the dataviz validator for colour blindness on our dark
 *  surface; on a map any two can meet, so monograms and names always back them up. */
export const COLORS = ['#338ced', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#e76624', '#00a888', '#eb6263'];
export const RIVALS = [
  { name: 'Paramount Dynamics', ceo: 'V. Sterling' }, { name: 'Omnicorp Union', ceo: 'H. Brandt' }, { name: 'Zenith & Sons', ceo: 'M. Okoye' }, { name: 'Blue Harbor', ceo: 'L. Tanaka' },
  { name: 'Kestrel Group', ceo: 'R. Moreau' }, { name: 'Northwind Trust', ceo: 'A. Lindqvist' }, { name: 'Titan Holdings', ceo: 'S. Petrov' },
];
/** `edge`: how fast rivals work and sell; `wit`: how carefully they plan (0..1). */
export const DIFFICULTY = [
  { name: 'Beginner', edge: 0.65, wit: 0.35 }, { name: 'Easy', edge: 0.82, wit: 0.55 }, { name: 'Normal', edge: 1, wit: 0.75 }, { name: 'Hard', edge: 1.15, wit: 0.9 }, { name: 'Ruthless', edge: 1.35, wit: 1 },
];
export const FUNDS = [5 * M, 10 * M, 20 * M, 50 * M];

export function money(v: number): string {
  const s = v < 0 ? '-' : '', a = Math.abs(v);
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2)}M`;
  if (a >= 1e4) return `${s}$${(a / 1e3).toFixed(0)}K`;
  return `${s}$${Math.round(a).toLocaleString('en-US')}`;
}
export const num = (v: number) => Math.round(v).toLocaleString('en-US');
export const pct = (v: number, d = 0) => `${(v * 100).toFixed(d)}%`;
