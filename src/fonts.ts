/**
 * The typefaces the lettering is set in: D-DIN Bold and D-DIN Condensed Bold, Datto's
 * open-source DIN 1451 (SIL Open Font License 1.1, https://fontlibrary.org/en/font/d-din).
 * The files are in fonts/, unmodified, with the licence.
 *
 * This is the catalogue only, plain data the viewer can read without the geometry code.
 * ./typeset.ts loads the fonts and measures text in them.
 */

/** A typeface: `bold` for the headline and the figures, `condensed` for the specification rows. */
export type Face = 'bold' | 'condensed';

export interface FontInfo {
  readonly face: Face;
  readonly label: string;
  /** In fonts/. */
  readonly file: string;
  /** brepjs's registry key. */
  readonly family: string;
}

export const fonts: readonly FontInfo[] = [
  { face: 'bold', label: 'D-DIN Bold', file: 'D-DIN-Bold.ttf', family: 'd-din-bold' },
  { face: 'condensed', label: 'D-DIN Condensed Bold', file: 'D-DINCondensed-Bold.ttf', family: 'd-din-condensed-bold' },
];

export function fontInfo(face: Face): FontInfo {
  return fonts.find((f) => f.face === face)!;
}
