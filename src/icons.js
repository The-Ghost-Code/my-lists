const paths = {
  today: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 5 2.5 2.5 5-5"/>',
  settings: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m9.6 3-.7 2.3-2 .9-2.2-.9L2.5 9l1.8 1.5v2.9L2.5 15l2.2 3.7 2.2-.8 2 .9.7 2.2h4.8l.7-2.2 2-.9 2.2.8 2.2-3.7-1.8-1.6v-2.9L21.5 9l-2.2-3.7-2.2.9-2-.9-.7-2.3Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  star: '<path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  bag: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14m-9 3h4"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  list: '<path d="M10 6h10m-10 6h10m-10 6h10M4 6h1m-1 6h1m-1 6h1"/>',
};

export const taskIcons = {
  shirt: ['👕', 'Shirt'],
  dishes: ['🍽️', 'Dishes'],
  tooth: ['🪥', 'Toothbrush'],
  snack: ['🍎', 'Apple'],
  stuffy: ['🧸', 'Teddy bear'],
  basket: ['🧺', 'Basket'],
  sparkles: ['✨', 'Sparkles'],
  sun: ['☀️', 'Sun'],
  moon: ['🌙', 'Moon'],
  bag: ['🎒', 'Backpack'],
  bath: ['🛁', 'Bath'],
  clean: ['🧹', 'Broom'],
  bed: ['🛏️', 'Bed'],
  water: ['💧', 'Water'],
  pet: ['🐶', 'Dog'],
  plant: ['🪴', 'Plant'],
  list: ['📋', 'Checklist'],
};

export const avatars = { fox: '🦊', rabbit: '🐰', parent: '🪴', child: '🌱' };

export function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
