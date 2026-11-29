export function normalizeLoopOffset(offset: number, span: number) {
  return span > 0 ? span + (((offset % span) + span) % span) : 0;
}
export function railViewIndex(offset: number, span: number, count: number) {
  if (span <= 0 || count < 2) return 0;
  const phase = normalizeLoopOffset(offset, span) - span;
  return Math.min(2, Math.round((phase / Math.max(span - span / count, 1)) * 2));
}
export function railViewOffset(view: number, span: number, count: number) {
  return (
    span + (Math.max(0, span - span / Math.max(count, 1)) * Math.min(2, Math.max(0, view))) / 2
  );
}
