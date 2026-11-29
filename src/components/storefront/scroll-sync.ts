/** Ignore subpixel rounding; reset stale inertia after native anchors, keys or scrollbar jumps. */
export function needsScrollResync(actual: number, animated: number) {
  return Number.isFinite(actual) && Number.isFinite(animated) && Math.abs(actual - animated) > 4;
}
