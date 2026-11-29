/**
 * Chevron colour drawn on the "back" sign blade: white on dark blades, dark on
 * light ones (cream on forest headers, organizer on-primary colours). Falls
 * back to white when the fill is not a plain hex colour.
 */
const DARK = '#1F2410';
const LIGHT = '#FFFFFF';

export function bladeChevronColor(bladeColor: string | undefined, forestFallback = LIGHT): string {
  if (!bladeColor) return forestFallback;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(bladeColor.trim());
  if (!match) return LIGHT;
  const hex = match[1]!.length === 3 ? match[1]!.split('').map((c) => c + c).join('') : match[1]!;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
  return luminance > 0.4 ? DARK : LIGHT;
}
