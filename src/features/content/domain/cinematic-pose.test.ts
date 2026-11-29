import { describe, it, expect } from "vitest";
import { createCinematicPose, fitCinematicFrame } from "./cinematic-pose";
describe("cinematic sculpture framing", () => {
  it.each([
    [320, 640],
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ])("keeps hero and scroll waypoints inside a %sx%s viewport", (width, height) => {
    const mobile = width < 900;
    const initial = createCinematicPose(mobile);
    const phases = [
      initial,
      { ...initial, x: 0, y: -0.19, scale: 0.64, spread: 0.34, rotationX: 1.1, rotationY: 1.2 },
      { ...initial, x: 0, y: -0.075, scale: 0.76, spread: 0.19, rotationX: 1.42, rotationY: 3.8 },
    ];
    for (const pose of phases) {
      for (const turn of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        const frame = fitCinematicFrame({ ...pose, turn }, { width, height }, mobile);
        expect(frame.scale).toBeGreaterThan(0);
        expect(Math.abs(frame.x) + frame.halfWidth).toBeLessThanOrEqual(width / 2);
        expect(Math.abs(frame.y) + frame.halfHeight).toBeLessThanOrEqual(height / 2);
      }
    }
  });
  it("remains finite during a collapsed viewport resize", () => {
    const frame = fitCinematicFrame(createCinematicPose(true), { width: 0, height: 0 }, true);
    expect(Object.values(frame).every(Number.isFinite)).toBe(true);
  });
  it("keeps the phone sculpture centred while leaving a desktop copy column", () => {
    const mobile = fitCinematicFrame(createCinematicPose(true), { width: 390, height: 844 }, true);
    const desktop = fitCinematicFrame(createCinematicPose(), { width: 1440, height: 900 }, false);
    expect(mobile.x).toBe(0);
    expect(desktop.x - desktop.halfWidth).toBeGreaterThan(0);
  });
});
