export type SpotlightHoleGeometry = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
};

/**
 * The spotlight hole eases toward its target only between two steps. The first
 * placement, and any placement while the system asks for reduced motion, jumps
 * straight to the target.
 */
export function shouldAnimateSpotlightHole(options: {
  alreadyPlaced: boolean;
  reduceMotion: boolean;
}): boolean {
  return options.alreadyPlaced && !options.reduceMotion;
}

export function buildSpotlightHoleGeometry(
  rect: { x: number; y: number; width: number; height: number },
  radius: number,
): SpotlightHoleGeometry {
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, radius };
}
