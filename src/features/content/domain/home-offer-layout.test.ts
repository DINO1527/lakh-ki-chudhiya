import { describe, expect, it } from "vitest";
import { getHomeOfferLayout } from "./home-offer-layout";
describe("home offer layout", () => {
  it("gives a single offer the full width", () => expect(getHomeOfferLayout(1)).toBe("single"));
  it("shows two offers together instead of repeating them", () =>
    expect(getHomeOfferLayout(2)).toBe("pair"));
  it("uses the looping rail for larger selections", () =>
    expect(getHomeOfferLayout(3)).toBe("rail"));
});
