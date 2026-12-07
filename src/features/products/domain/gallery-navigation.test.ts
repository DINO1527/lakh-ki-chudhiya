import { describe, expect, it } from "vitest";
import { photoSwipeDirection } from "./gallery-navigation";
const start = { x: 100, y: 100 };
describe("gallery gesture intention", () => {
  it("advances on a left swipe and goes back on a right swipe", () => {
    expect(photoSwipeDirection(start, { x: 20, y: 110 }, 2)).toBe(1);
    expect(photoSwipeDirection(start, { x: 180, y: 110 }, 2)).toBe(-1);
  });
  it("keeps vertical and diagonal reading gestures as scrolling", () => {
    expect(photoSwipeDirection(start, { x: 130, y: 220 }, 2)).toBeNull();
    expect(photoSwipeDirection(start, { x: 160, y: 160 }, 2)).toBeNull();
  });
  it("does not turn a tap or small drag into navigation", () => {
    expect(photoSwipeDirection(start, { x: 100, y: 100 }, 2)).toBeNull();
    expect(photoSwipeDirection(start, { x: 145, y: 100 }, 2)).toBeNull();
  });
  it("keeps single or missing images static", () => {
    expect(photoSwipeDirection(start, { x: 0, y: 100 }, 1)).toBeNull();
    expect(photoSwipeDirection(start, { x: 0, y: 100 }, 0)).toBeNull();
  });
});
