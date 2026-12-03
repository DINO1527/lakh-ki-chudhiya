export type CinematicPose = {
  x: number;
  y: number;
  scale: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  spread: number;
  cameraZ: number;
  turn: number;
  light: number;
  entrance: number;
};
export function createCinematicPose(mobile = false): CinematicPose {
  return {
    x: mobile ? 0 : 0.245,
    y: mobile ? -0.23 : -0.015,
    scale: 1,
    rotationX: 0.64,
    rotationY: -0.28,
    rotationZ: -0.3,
    spread: 0.235,
    cameraZ: 6.2,
    turn: 0,
    light: 0,
    entrance: 1,
  };
}

/** Project parallel circular bands into the camera plane, then keep their envelope inside it. */
export function fitCinematicFrame(
  pose: CinematicPose,
  viewport: { width: number; height: number },
  mobile: boolean,
) {
  const width = Math.max(0.001, viewport.width),
    height = Math.max(0.001, viewport.height);
  const x = pose.rotationX,
    y = pose.rotationY + pose.turn,
    z = pose.rotationZ;
  const normalX = -Math.cos(y) * Math.sin(z);
  const normalY = Math.cos(x) * Math.cos(z) - Math.sin(x) * Math.sin(y) * Math.sin(z);
  const halfStack = 2 * pose.spread + 0.08;
  const extent = (normal: number) =>
    0.94 * Math.sqrt(Math.max(0, 1 - normal * normal)) + halfStack * Math.abs(normal);
  const modelWidth = 2 * extent(normalX),
    modelHeight = 2 * extent(normalY);
  const scale =
    Math.min((width * (mobile ? 0.88 : 0.48)) / modelWidth, (height * 0.75) / modelHeight) *
    pose.scale *
    (0.85 + 0.15 * pose.entrance);
  const halfWidth = (modelWidth * scale) / 2,
    halfHeight = (modelHeight * scale) / 2;
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
  return {
    scale,
    x: clamp(
      pose.x * width,
      -width / 2 + halfWidth + 0.01 * width,
      width / 2 - halfWidth - 0.01 * width,
    ),
    y: clamp(
      pose.y * height,
      -height / 2 + halfHeight + 0.01 * height,
      height / 2 - halfHeight - 0.01 * height,
    ),
    halfWidth,
    halfHeight,
  };
}
