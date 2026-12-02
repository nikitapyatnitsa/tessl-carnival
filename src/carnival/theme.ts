/**
 * The carnival's colours, fonts and sizes. Games draw with these rather than
 * their own values, so every booth on the midway looks like it belongs. The
 * colours are red: a deep crimson night, red and cream awning stripes, and a
 * bright red accent, with a warm amber for danger so it stands apart.
 */
export const theme = {
  colors: {
    background: '#1c0a0c',
    surface: '#3d171b',
    text: '#fbeeee',
    muted: '#c99ea2',
    accent: '#e63946',
    danger: '#ffb347',
    stripeA: '#b3121b',
    stripeB: '#f6e7e7',
    water: '#8cc3db',
    wood: '#5e4636',
  },
  font: {
    family: 'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif',
    small: 14,
    body: 18,
    title: 32,
  },
  radius: 12,
  canvas: {
    width: 800,
    height: 500,
  },
} as const;

/** Canvas font string, e.g. canvasFont('title') → 'bold 32px Palatino, …'. */
export function canvasFont(size: 'small' | 'body' | 'title', weight: 'normal' | 'bold' = 'normal') {
  return `${weight} ${theme.font[size]}px ${theme.font.family}`;
}

/** Exposes the theme to CSS as custom properties, e.g. --color-accent. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const [name, value] of Object.entries(theme.colors)) {
    root.style.setProperty(`--color-${name}`, value);
  }
  root.style.setProperty('--font-family', theme.font.family);
  root.style.setProperty('--radius', `${theme.radius}px`);
}
