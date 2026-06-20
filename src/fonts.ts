// Catalog of bundled OFL fonts. Loaded at runtime from /fonts via opentype.js.
// See NOTICES.md for license/attribution.

import { BASE_URL } from './basePath';

export interface FontEntry {
  id: string;
  label: string;
  file: string;
}

export const FONTS: FontEntry[] = [
  { id: 'anton', label: 'Anton', file: 'Anton-Regular.ttf' },
  { id: 'bebas', label: 'Bebas Neue', file: 'BebasNeue-Regular.ttf' },
  { id: 'montserrat', label: 'Montserrat', file: 'Montserrat.ttf' },
  { id: 'playfair', label: 'Playfair Display', file: 'PlayfairDisplay.ttf' },
  { id: 'poppins', label: 'Poppins', file: 'Poppins-Bold.ttf' },
];

export const DEFAULT_FONT_ID = 'anton';

export function fontUrl(id: string): string {
  const entry = FONTS.find((f) => f.id === id) ?? FONTS[0];
  return `${BASE_URL}fonts/${entry.file}`;
}
