type PhotoPoint = { x: number; y: number };

/** Horizontal intention must be clear enough to preserve page scrolling and taps. */
export function photoSwipeDirection(
  start: PhotoPoint,
  end: PhotoPoint,
  imageCount: number,
): -1 | 1 | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (imageCount < 2 || Math.abs(dx) <= 45 || Math.abs(dx) <= Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 1 : -1;
}
