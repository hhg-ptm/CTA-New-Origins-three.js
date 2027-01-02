/** Dibujos de las aplicaciones, en una caja de 24 × 24. */
const DRAW = {
  call: '<path d="M7 3.5 9.6 8 7.7 9.9c1 2.6 3.8 5.4 6.4 6.4L16 14.4l4.5 2.6c.2 2-1.6 3.6-3.5 3.5C10 20 4 14 3.5 7 3.4 5.1 5 3.3 7 3.5z" fill="#fff"/>',
  chat: '<path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17h-8l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5z" fill="#fff"/><path d="M7 9.5h10M7 12.8h6" stroke="var(--c)" stroke-width="1.6" stroke-linecap="round"/>',
  web: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17" fill="none" stroke="#fff" stroke-width="1.5"/>',
  camera: '<path d="M4 7h3.5L9 4.5h6L16.5 7H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 7z" fill="#fff"/><circle cx="12" cy="13" r="3.8" fill="none" stroke="var(--c)" stroke-width="1.9"/>',
  car: '<path d="M4 11 6 6.5C6.3 5.6 7 5 8 5h8c1 0 1.7.6 2 1.5l2 4.5c1 .4 1.5 1 1.5 2v5H19v-2H5v2H2.5v-5c0-1 .5-1.6 1.5-2z" fill="#fff"/><path d="M6.5 10.5 8 7h8l1.5 3.5z" fill="var(--c)"/><circle cx="6.5" cy="13.5" r="1.2" fill="var(--c)"/><circle cx="17.5" cy="13.5" r="1.2" fill="var(--c)"/>',
  bank: '<path d="M12 3 3 8v2h18V8zM5 12h2.5v5H5zM10.8 12h2.5v5h-2.5zM16.5 12H19v5h-2.5zM3 18.5h18V21H3z" fill="#fff"/>',
  map: '<path d="M12 2.5c-4 0-6.8 3-6.8 6.6 0 5 6.8 12.4 6.8 12.4s6.8-7.4 6.8-12.4c0-3.6-2.8-6.6-6.8-6.6z" fill="#fff"/><circle cx="12" cy="9.2" r="2.6" fill="var(--c)"/>',
  bus: '<rect x="4" y="3.5" width="16" height="15" rx="2.5" fill="#fff"/><path d="M6 6.5h12v6H6z" fill="var(--c)"/><path d="M6 18h3v3H6zM15 18h3v3h-3z" fill="#fff"/><circle cx="7.5" cy="15.5" r="1.1" fill="var(--c)"/><circle cx="16.5" cy="15.5" r="1.1" fill="var(--c)"/>',
  social: '<circle cx="8" cy="8.5" r="3.5" fill="#fff"/><circle cx="16.5" cy="9.5" r="2.8" fill="#fff" fill-opacity=".75"/><path d="M1.5 19c0-4 3-6 6.5-6s6.5 2 6.5 6z" fill="#fff"/><path d="M16 19c0-2.2-.7-4-1.8-5.2 4.3-1 8.3.7 8.3 5.2z" fill="#fff" fill-opacity=".75"/>',
  gallery: '<rect x="3" y="4.5" width="18" height="15" rx="2" fill="#fff"/><path d="m5 17 4.5-6 3.5 4 2.5-2.5L19 17z" fill="var(--c)"/><circle cx="15.5" cy="8.8" r="1.6" fill="var(--c)"/>',
  deal: '<path d="M4 9h11l-3.2-3.2 1.7-1.7L19.4 10 18 11.4H4zM20 15H9l3.2 3.2-1.7 1.7L4.6 14 6 12.6h14z" fill="#fff"/>',
  key: '<circle cx="8" cy="8" r="5" fill="#fff"/><circle cx="7" cy="7" r="1.7" fill="var(--c)"/><path d="m11 9.500 9.500 9.500v2.500h-3.500v-2.300h-2.300v-2.300h-2.300L9 13.500z" fill="#fff"/>',
  shed: '<path d="M12 3 2.5 8.5V21h19V8.5z" fill="#fff"/><path d="M6.5 11.5h11V21h-11z" fill="var(--c)"/><path d="M6.5 14h11M6.5 17h11" stroke="#fff" stroke-width="1.3"/>',
  home: '<path d="M12 3 2 11.500h3V21h14v-9.500h3z" fill="#fff"/><path d="M10 14h4v7h-4z" fill="var(--c)"/>',
  zones: '<path d="M3 5.5 9 3l6 2.5L21 3v15.5L15 21l-6-2.5L3 21z" fill="#fff"/><path d="M9 3v15.5M15 5.5V21" stroke="var(--c)" stroke-width="1.5"/><path d="m10.5 9 3 1.200v4l-3-1.200z" fill="var(--c)"/>',
  settings: '<path d="M4 7h16M4 12h16M4 17h16" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/><circle cx="9" cy="7" r="2.6" fill="#fff"/><circle cx="15.5" cy="12" r="2.6" fill="#fff"/><circle cx="7.5" cy="17" r="2.6" fill="#fff"/>',
} as const;

export type AppIcon = keyof typeof DRAW;

export function appIcon(name: AppIcon, color: string): HTMLElement {
  const node = document.createElement('i');
  node.className = 'ph-icon';
  node.style.setProperty('--c', color);
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${DRAW[name]}</svg>`;
  return node;
}
