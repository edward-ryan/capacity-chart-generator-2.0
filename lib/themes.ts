/**
 * The approved color pairs, by name. A chart spec picks one of these by
 * name, so a spec can never produce an off-brand color combination.
 * The Style step shows the same list, in the same order.
 */
export interface Theme {
  /** Name used in chart specs. */
  name: ThemeName;
  /** Short description for people. */
  label: string;
  group: 'light' | 'dark';
  bg: string;
  fg: string;
}

export type ThemeName =
  | 'light' | 'light-navy' | 'lilac' | 'lilac-navy' | 'yellow'
  | 'dark' | 'navy' | 'dark-lilac' | 'navy-lilac' | 'red' | 'blue';

export const THEMES: Theme[] = [
  { name: 'light', label: 'White, black', group: 'light', bg: '#FFFFFF', fg: '#000000' },
  { name: 'light-navy', label: 'White, navy', group: 'light', bg: '#FFFFFF', fg: '#130831' },
  { name: 'lilac', label: 'Lilac, black', group: 'light', bg: '#C1BBD8', fg: '#000000' },
  { name: 'lilac-navy', label: 'Lilac, navy', group: 'light', bg: '#C1BBD8', fg: '#130831' },
  { name: 'yellow', label: 'Yellow, black', group: 'light', bg: '#E9FF70', fg: '#000000' },
  { name: 'dark', label: 'Black, white', group: 'dark', bg: '#000000', fg: '#FFFFFF' },
  { name: 'navy', label: 'Navy, white', group: 'dark', bg: '#130831', fg: '#FFFFFF' },
  { name: 'dark-lilac', label: 'Black, lilac', group: 'dark', bg: '#000000', fg: '#C1BBD8' },
  { name: 'navy-lilac', label: 'Navy, lilac', group: 'dark', bg: '#130831', fg: '#C1BBD8' },
  { name: 'red', label: 'Red, white', group: 'dark', bg: '#E6194D', fg: '#FFFFFF' },
  { name: 'blue', label: 'Blue, white', group: 'dark', bg: '#0D63F8', fg: '#FFFFFF' },
];

export const THEME_NAMES = THEMES.map(t => t.name);

export const themeByName = (name: string): Theme | undefined => THEMES.find(t => t.name === name);

/** The theme for a pair of colors, if it is one of the approved pairs. */
export const themeForColors = (bg: string, fg: string): Theme | undefined =>
  THEMES.find(t => t.bg.toLowerCase() === (bg || '').toLowerCase() && t.fg.toLowerCase() === (fg || '').toLowerCase());
