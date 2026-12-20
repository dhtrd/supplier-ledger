/**
 * Small copy of an account logo for lists and signing links (speed audit
 * phase 2, owner sheet 2026-12-20): WebP, at most 128 px a side, ≤ 6 KB.
 * Used by the one-off migration; the app makes the same copy in the browser.
 */
import sharp from 'sharp';

export const SMALL_MAX_BYTES = 6144;
const SIDES = [128, 112, 96];
const QUALITIES = [82, 70, 58, 46];

export function needsSmallLogo(logo: Uint8Array | null | undefined): boolean {
  return logo instanceof Uint8Array && logo.byteLength > SMALL_MAX_BYTES;
}

export async function shrinkLogo(logo: Uint8Array): Promise<Uint8Array> {
  for (const side of SIDES)
    for (const quality of QUALITIES) {
      const out = await sharp(Buffer.from(logo))
        .rotate() // honour EXIF orientation, like the browser does
        .resize(side, side, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .webp({ quality })
        .toBuffer();
      if (out.byteLength <= SMALL_MAX_BYTES) return new Uint8Array(out);
    }
  throw new Error('logo could not be made small enough');
}
