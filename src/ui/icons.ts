import type { IconName } from '../game/style';

/** Trazos de cada dibujo en una caja de 100 × 62; `C` es el color del artículo y `D`, el mismo más oscuro. */
const HEAD = '<path d="M50 14c-10 0-14 7-14 16 0 11 6 20 14 20s14-9 14-20c0-9-4-16-14-16z" fill="#d9ab86"/>';
const head = (over: string, under = ''): string => under + HEAD + over;
const DRAW: Record<IconName, string> = {
  shirt: '<path d="M38 8 24 14 14 44l9 3 7-17v26h40V30l7 17 9-3L76 14 62 8c-3 6-21 6-24 0z" fill="C"/><path d="M50 13v43" stroke="D" stroke-width="1.6"/><path d="m40 9 10 8 10-8" fill="none" stroke="D" stroke-width="2.4"/>',
  tee: '<path d="M38 8 20 15l-6 16 12 4 4-6v27h40V29l4 6 12-4-6-16-18-7c-3 6-21 6-24 0z" fill="C"/><path d="M38 8c3 6 21 6 24 0" fill="none" stroke="D" stroke-width="2.4"/>',
  jacket: '<path d="M37 7 23 13 13 46l10 3 7-18v27h40V31l7 18 10-3-10-33-14-6-13 9z" fill="C"/><path d="M50 17v41M37 7l6 17 7-7 7 7 6-17" fill="none" stroke="D" stroke-width="2.4"/><path d="M34 44h9M57 44h9" stroke="D" stroke-width="2"/>',
  vest: '<path d="M38 8 24 14 14 44l9 3 7-17v26h40V30l7 17 9-3L76 14 62 8z" fill="#e4e2da"/><path d="M37 9 32 18v39h36V18l-5-9-13 21z" fill="C"/><path d="M50 30v27" stroke="D" stroke-width="2"/>',
  trousers: '<path d="M35 5h30l5 53H56l-6-34-6 34H30z" fill="C"/><path d="M35 11h30" stroke="D" stroke-width="2.6"/>',
  shorts: '<path d="M32 12h36l7 34H54l-4-14-4 14H25z" fill="C"/><path d="M32 18h36" stroke="D" stroke-width="2.6"/>',
  skirt: '<path d="M38 7h24l16 48H22z" fill="C"/><path d="M38 12h24M44 14l-7 40M56 14l7 40M50 14v41" stroke="D" stroke-width="2"/>',
  shoes: '<path d="M14 12h15v22l15 8c4 2 4 8 2 10H14zM56 12h15v22l15 8c4 2 4 8 2 10H56z" fill="C"/><path d="M14 52h33M56 52h33" stroke="D" stroke-width="4"/>',
  hat: '<path d="M33 40c0-18 4-26 11-26 3 0 4 2 6 2s3-2 6-2c7 0 11 8 11 26z" fill="C"/><path d="M33 33h34v7H33z" fill="D"/><ellipse cx="50" cy="42" rx="38" ry="7" fill="C"/>',
  beanie: '<path d="M27 42c0-22 9-32 23-32s23 10 23 32z" fill="C"/><rect x="24" y="38" width="52" height="13" rx="5" fill="D"/>',
  cap: '<path d="M25 40c0-18 9-27 24-27s22 9 22 25z" fill="C"/><path d="M25 40c14-5 32-5 46-2 10 2 17 6 18 10-18-3-46-4-64-8z" fill="D"/>',
  glasses: '<rect x="14" y="22" width="30" height="19" rx="8" fill="C"/><rect x="56" y="22" width="30" height="19" rx="8" fill="C"/><path d="M44 29c4-3 8-3 12 0M14 27 7 22M86 27l7-5" fill="none" stroke="C" stroke-width="3.5"/>',
  backpack: '<rect x="30" y="11" width="40" height="46" rx="12" fill="C"/><rect x="36" y="33" width="28" height="18" rx="4" fill="D"/><path d="M42 11c0-8 16-8 16 0" fill="none" stroke="D" stroke-width="3.5"/>',
  satchel: '<path d="M30 28C34 2 66 2 70 28" fill="none" stroke="D" stroke-width="3.5"/><rect x="24" y="27" width="52" height="30" rx="5" fill="C"/><path d="M24 30h52v11H54v5h-8v-5H24z" fill="D"/>',
  scarf: '<path d="M27 14c12 8 34 8 46 0 5 5 5 11 0 15-12 7-34 7-46 0-5-4-5-10 0-15z" fill="C"/><path d="m56 30 14-3 6 30H62z" fill="D"/>',
  headphones: '<path d="M24 42C22 6 78 6 76 42" fill="none" stroke="C" stroke-width="6"/><rect x="18" y="33" width="14" height="23" rx="6" fill="D"/><rect x="68" y="33" width="14" height="23" rx="6" fill="D"/>',
  gloves: '<path d="M22 56V30l-7-9 5-4 7 7V9h6v14h2V6h6v17h2v-14h6v30l-3 17zM78 56V30l7-9-5-4-7 7V9h-6v14h-2V6h-6v17h-2v-14h-6v30l3 17z" fill="C"/>',
  hair: head('<path d="M34 31C31 12 40 8 51 8s18 5 15 23c-2-7-5-9-9-10-8 3-16 2-19 1-2 2-3 5-4 9z" fill="C"/>'),
  cropped: head('<path d="M36 27c-1-10 5-15 14-15s15 5 14 15c-2-5-7-7-14-7s-12 2-14 7z" fill="C"/>'),
  curly: head('<g fill="C"><circle cx="35" cy="23" r="8"/><circle cx="40" cy="13" r="8"/><circle cx="50" cy="9" r="8"/><circle cx="60" cy="13" r="8"/><circle cx="65" cy="23" r="8"/><circle cx="50" cy="15" r="7"/><circle cx="33" cy="32" r="5"/><circle cx="67" cy="32" r="5"/></g>'),
  bald: head('<path d="M42 19c3-3 7-3 9-2" stroke="#f6d8bd" stroke-width="2.4" fill="none"/>'),
  long: head('<path d="M34 34c-1-17 5-21 16-21s17 4 16 21c-2-8-5-11-8-13-6 2-13 2-17 1-3 2-5 5-7 12z" fill="C"/>', '<path d="M50 6C33 6 29 17 29 32l-3 25h48l-3-25C71 17 67 6 50 6z" fill="D"/>'),
  bob: head('<path d="M34 34c-1-17 5-21 16-21s17 4 16 21c-2-8-5-11-8-13-6 2-13 2-17 1-3 2-5 5-7 12z" fill="C"/>', '<path d="M50 6C33 6 28 17 28 30v15h44V30C72 17 67 6 50 6z" fill="D"/>'),
  bun: head('<circle cx="50" cy="7" r="7" fill="D"/><path d="M35 29c-1-12 6-17 15-17s16 5 15 17c-3-7-8-9-15-9s-12 2-15 9z" fill="C"/>'),
  ponytail: head('<path d="M35 29c-1-12 6-17 15-17s16 5 15 17c-3-7-8-9-15-9s-12 2-15 9z" fill="C"/>', '<path d="M62 14c16 2 17 18 11 40-6-8-6-22-13-32z" fill="D"/>'),
  dye: '<path d="M38 20h24l4 36H34z" fill="C"/><path d="M42 8h16v12H42z" fill="D"/><path d="M41 32h18" stroke="#fff" stroke-opacity=".6" stroke-width="5"/>',
  beard: head('<path d="M36 31c0 18 7 25 14 25s14-7 14-25c-3 5-5 6-8 5-4-2-8-2-12 0-3 1-5 0-8-5z" fill="C"/><path d="M45 41h10" stroke="#a8604e" stroke-width="2"/>'),
  moustache: head('<path d="M50 35c3-3 9-2 12 3-4 2-9 2-12 0-3 2-8 2-12 0 3-5 9-6 12-3z" fill="C"/>'),
  goatee: head('<path d="M50 35c3-2 7-1 8 3l-1 7c-1 6-4 8-7 8s-6-2-7-8l-1-7c1-4 5-5 8-3zm-4 5h8v3h-8z" fill-rule="evenodd" fill="C"/>'),
  razor: '<path d="m20 18 34 16-4 9-33-13z" fill="C"/><path d="M50 36 84 14l5 7-34 23z" fill="#5a3a26"/><circle cx="53" cy="38" r="3" fill="#d9a441"/>',
  paint: '<path d="M8 42c0-6 3-9 9-10l10-2 9-13c2-3 5-4 9-4h15c5 0 8 1 11 4l9 12 9 2c5 1 7 4 7 9v6H8z" fill="C"/><path d="m36 29 6-9c1-1 2-2 4-2h4v11zM55 18h5c3 0 5 1 6 3l6 8H55z" fill="#1d252a"/><g fill="#17181a"><circle cx="26" cy="47" r="9"/><circle cx="76" cy="47" r="9"/></g><g fill="#aeb4b8"><circle cx="26" cy="47" r="4.5"/><circle cx="76" cy="47" r="4.5"/></g>',
  moto: '<path d="M24 46 34 20M76 46 58 34" stroke="#8d959a" stroke-width="4" stroke-linecap="round"/><path d="M28 17h10" stroke="#1d252a" stroke-width="4" stroke-linecap="round"/><path d="M40 34h20l4 10H44z" fill="#4c5459"/><path d="M35 22c6-6 17-6 24 2l1 7-22 3zM58 25l26-6-6 9-18 4z" fill="C"/><path d="M56 23l22-3-3 4-17 4z" fill="#1d252a"/><g fill="none" stroke="#17181a" stroke-width="5"><circle cx="23" cy="46" r="11"/><circle cx="77" cy="46" r="11"/></g>',
  finish: '<circle cx="50" cy="31" r="25" fill="C"/><path d="M33 26c2-8 9-13 17-13" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M30 46c12 9 30 8 40-4" stroke="D" stroke-width="5" fill="none"/>',
  rim: '<circle cx="50" cy="31" r="27" fill="#17181a"/><circle cx="50" cy="31" r="19" fill="none" stroke="C" stroke-width="3.5"/><path d="M50 31V13M50 31l17-6M50 31l11 15M50 31 39 46M50 31l-17-6" stroke="C" stroke-width="5.5"/><circle cx="50" cy="31" r="5" fill="D"/>',
  vinyl: '<rect x="18" y="9" width="64" height="44" rx="5" fill="#6d7378"/><path d="M34 9h12L34 53H22zM54 9h12L54 53H42z" fill="C"/>',
  window: '<path d="M14 50 30 15c1-3 3-4 6-4h36c4 0 6 1 7 5l7 34z" fill="C"/><path d="M14 50h72" stroke="D" stroke-width="5"/><path d="m36 20-8 20M46 20l-5 12" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>',
  glow: '<ellipse cx="50" cy="46" rx="42" ry="10" fill="C" opacity=".45"/><ellipse cx="50" cy="46" rx="30" ry="6" fill="C"/><path d="M18 36c0-5 3-7 8-8l7-1 8-11h20l10 11 6 1c4 1 6 3 6 8v5H18z" fill="#2b2f33"/>',
  spoiler: '<path d="M14 18h72l-5 9H19z" fill="C"/><path d="M30 27v16M70 27v16" stroke="D" stroke-width="5"/><path d="M12 45c22-6 54-6 76 0v9H12z" fill="#5b6166"/>',
  engine: '<rect x="28" y="22" width="44" height="28" rx="4" fill="C"/><path d="M36 22v-8h28v8M28 30H18v14h10M72 28h8v18h-8" fill="none" stroke="D" stroke-width="5"/><path d="M38 30v12M46 30v12M54 30v12M62 30v12" stroke="D" stroke-width="3"/>',
  brakes: '<circle cx="46" cy="31" r="25" fill="#9ba1a5"/><circle cx="46" cy="31" r="9" fill="#3a3e42"/><g fill="#5c6266"><circle cx="46" cy="14" r="2.4"/><circle cx="46" cy="48" r="2.4"/><circle cx="29" cy="31" r="2.4"/><circle cx="34" cy="19" r="2.4"/><circle cx="34" cy="43" r="2.4"/></g><path d="M58 9c14 6 20 14 20 22s-6 17-20 22l-5-10c13-7 13-17 0-24z" fill="C"/>',
  tyre: '<circle cx="50" cy="31" r="27" fill="#17181a"/><circle cx="50" cy="31" r="25" fill="none" stroke="C" stroke-width="3.5" stroke-dasharray="6 4"/><circle cx="50" cy="31" r="14" fill="#8d9296"/><circle cx="50" cy="31" r="5" fill="#3a3e42"/>',
  armour: '<path d="M50 5 76 13v17c0 14-10 23-26 28-16-5-26-14-26-28V13z" fill="C"/><path d="M50 5v53c16-5 26-14 26-28V13z" fill="D"/>',
  exhaust: '<path d="M8 22h40l8-6v30l-8-6H8z" fill="C"/><ellipse cx="60" cy="31" rx="10" ry="18" fill="D"/><ellipse cx="60" cy="31" rx="6" ry="12" fill="#101113"/><path d="M76 22c6 2 6 16 0 18M84 17c9 4 9 24 0 28" fill="none" stroke="C" stroke-width="3" stroke-linecap="round"/>',
  smoke: '<circle cx="24" cy="40" r="17" fill="#17181a"/><circle cx="24" cy="40" r="8" fill="#8d9296"/><g fill="C"><circle cx="48" cy="44" r="11"/><circle cx="62" cy="34" r="13"/><circle cx="78" cy="42" r="12"/><circle cx="80" cy="22" r="10"/><circle cx="64" cy="17" r="8"/></g>',
  wrench: '<path d="M70 8a14 14 0 0 0-17 17L25 45a7 7 0 1 0 9 9l23-25a14 14 0 0 0 18-16l-8 7-7-2-2-7z" fill="C"/>',
};

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const darker = (color: number): string => hex((((color >> 16) & 255) * 0.62) << 16 | (((color >> 8) & 255) * 0.62) << 8 | (color & 255) * 0.62);

/** Dibujo teñido del color del artículo, listo para un `src`. */
export function icon(name: IconName, color: number): string {
  const art = DRAW[name].replaceAll('"C"', `"${hex(color)}"`).replaceAll('"D"', `"${darker(color)}"`);
  // Un halo claro: así lo negro se distingue del panel oscuro.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 108 70" width="320" height="200"><filter id="h" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="m"/><feFlood flood-color="#f3ecdd" flood-opacity=".5"/><feComposite in2="m" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#h)">${art}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
