// Own icons on a 24-unit grid, in the style of Orthodrome's: outline with a light fill. Also available as HTML for the map markers.
const PATHS = {
  world: '<circle cx="12" cy="12" r="8.6" class="f"/><path d="M3.4 12h17.2M12 3.4c-5 5-5 12.2 0 17.2M12 3.4c5 5 5 12.2 0 17.2"/>',
  site: '<path d="M4 20.5V8.5l7-4v16M11 20.5V10.5l9 2v8" class="f"/><path d="M2.5 20.5h19M7 11v.1M7 14.5v.1M14.5 14.8v.1M17 14.8v.1"/>',
  hammer: '<path d="M8 4.5 12.5 3l5 4.5-1.8 1.8L13 8l-2 2-3.5-3z" class="f"/><path d="M11 9.5 4 17.6l2.6 2.6L14 12"/>',
  marketing: '<path d="M4 9.5v5h3l8.5 4.5v-14L7 9.5z" class="f"/><path d="M18.5 9a4 4 0 0 1 0 6M7.5 14.5l1.4 5h2.6l-1.3-4"/>',
  research: '<path d="M10 3.5 14.5 6l-4 7-4.5-2.6z" class="f"/><path d="M14 9.5a6.2 6.2 0 0 1-1.5 10.8M5 20.5h14M6 16.5h7"/>',
  stats: '<path d="M5 20v-7h3.5v7zM10.25 20V4h3.5v16zM15.5 20V9.5H19V20z" class="f"/><path d="M3 20h18"/>',
  leaders: '<path d="M9 20.5v-13h6v13M3 20.5v-8h6M21 20.5v-5.5h-6" class="f"/><path d="M2 20.5h20M12 4.5V3"/>',
  presence: '<path d="M4 8h16v11.5H4z" class="f"/><path d="M9 8V5h6v3M4 13h16M12 12v2.5"/>',
  wealth: '<path d="M3 19.5 5 14h5l2 5.5zM12 19.5l2-5.5h5l2 5.5zM7.5 12.5l2-5.5h5l2 5.5z" class="f"/>',
  economy: '<path d="M3 3.5v17h18"/><path d="m6 15 4-4.5 3.5 3L20 6M15.5 6H20v4.5"/>',
  share: '<path d="M12 3.5v8.5l7 5A8.6 8.6 0 1 1 12 3.500z" class="f"/><path d="M15 3.800a8.600 8.600 0 0 1 5.500 9L15 10z"/>',
  bonus: '<circle cx="6" cy="17" r="3" class="f"/><circle cx="18" cy="17" r="3" class="f"/><circle cx="12" cy="6" r="3" class="f"/><path d="m7.500 14.400 3-5.700M16.500 14.400l-3-5.700M9 17h6"/>',
  desires: '<path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 1.700c0 3.300-2 6.800-9 11.800z" class="f"/>',
  hardhat: '<path d="M4 16.500a8 8 0 0 1 16 0z" class="f"/><path d="M2.500 16.500h19v2.500h-19zM10 9V6.500h4V9"/>',
  build: '<path d="M3 20.500h9M4 20.500V17h7v3.500M5 17v-5h5l1.500 5" class="f"/><path d="m9.500 12 5-7.500L20 9l-1.500 5M16 14h5l-1 3.500h-3z"/>',
  exec: '<circle cx="12" cy="6" r="3.200" class="f"/><path d="M5 20.500v-4.500a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v4.500z" class="f"/><path d="m12 11 1.500 3.500L12 18l-1.500-3.500z"/>',
  print: '<path d="M3.500 5h14v14.500h-14z" class="f"/><path d="M17.500 9h3v9a1.500 1.500 0 0 1-3 0M6.500 8.500h8M6.500 12h3.500v4H6.500zM12.500 12h2M12.500 16h2"/>',
  radio: '<path d="M3 9h18v10.500H3z" class="f"/><path d="M6 9 17 4"/><circle cx="8.500" cy="14.200" r="2.800"/><path d="M14.500 12.500h3.500M14.500 16h3.500"/>',
  tv: '<path d="M3 8h18v11H3z" class="f"/><path d="m8 3.500 4 4.500 4-4.500M8 21.500v-2.500M16 21.500v-2.500M17.500 11.500v.1M17.500 15v.1"/>',
  dollar: '<path d="M16.500 7.500C15.500 5.800 14 5.300 12 5.300c-2.700 0-4.500 1.200-4.500 3.200 0 4.600 9.200 2.300 9.200 7 0 2-1.900 3.300-4.700 3.300-2.300 0-4-.8-5-2.600M12 2.800v18.400"/>',
  capitol: '<path d="M3.500 20.500h17M5 18h14M12 3.500 3.500 9.500h17z" class="f"/><path d="M6.500 9.500V18M10.200 9.500V18M13.800 9.500V18M17.500 9.500V18"/>',
  bulb: '<path d="M8.500 15.500a6.300 6.300 0 1 1 7 0V18h-7z" class="f"/><path d="M9.500 21h5M12 18v-5M10 11l2 2 2-2"/>',
  dish: '<path d="M4.500 5.500a10.500 10.500 0 0 0 14 14z" class="f"/><path d="m11.500 12.500 4.500-4.500M8 18l-2 3M17 4a4 4 0 0 1 3.500 3.500"/><circle cx="16.200" cy="7.800" r="1.200"/>',
  flask: '<path d="M9 3h6M10 3v6L4.500 18.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3" class="f"/><path d="M7.500 15h9"/>',
  smile: '<circle cx="12" cy="12" r="8.500" class="f"/><path d="M8.500 14.500c2 2.300 5 2.300 7 0M9 9.500v.1M15 9.500v.1"/>',
  search: '<circle cx="10.500" cy="10.500" r="6.500" class="f"/><path d="m15.500 15.500 5 5"/>',
  card: '<path d="m7 5.500 9-2 3.500 14.500-9 2z" class="f"/><path d="M7 7.500 4 9l3 11 2.500-.500"/>',
  menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', lock: '<path d="M5.500 11h13v9.500h-13z" class="f"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', check: '<path d="m4.500 12.500 5 5 10-11"/>',
  plane: '<path d="M12 2.500c1 0 1.500 1 1.500 2.200v5l7.500 4.300v2l-7.500-2.300v4.300l2.300 1.700v1.500L12 20.300l-3.800.900v-1.500l2.300-1.700v-4.300L3 16v-2l7.500-4.300v-5C10.500 3.500 11 2.500 12 2.500z" class="f"/>',
} as const;
export type IconName = keyof typeof PATHS;
const attrs = 'viewBox="0 0 24 24" class="ico" aria-hidden="true"';
export const iconHtml = (n: IconName) => `<svg ${attrs}>${PATHS[n]}</svg>`;
export const Icon = ({ n }: { n: IconName }) => <svg viewBox="0 0 24 24" className="ico" aria-hidden dangerouslySetInnerHTML={{ __html: PATHS[n] }} />;
