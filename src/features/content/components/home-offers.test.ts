import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeOffers } from "./home-offers";
import type { PublicStorefrontOffer } from "../../products/domain/catalogue";

const offer: PublicStorefrontOffer = {
  id: "offer-1",
  name: "The burgundy edit",
  targetType: "collection",
  targetName: "Burgundy",
  targetSlug: "burgundy",
  minimumSets: 2,
  discountBasisPoints: 1250,
  endsAt: "2026-12-10T18:29:59Z",
  bannerImage: null,
};
describe("homepage offer presentation", () => {
  it("omits the section when no offer is published", () => {
    expect(renderToStaticMarkup(createElement(HomeOffers, { offers: [] }))).toBe("");
  });
  it("renders one offer once, with all eligibility and expiry details", () => {
    const html = renderToStaticMarkup(createElement(HomeOffers, { offers: [offer] }));
    expect(html).toContain('data-offer-layout="single"');
    expect(html.match(/The burgundy edit/g)).toHaveLength(1);
    expect(html).toContain(
      "Save 12.5% when you buy 2 or more complete sets from the Burgundy collection.",
    );
    expect(html).toContain("Until Dec 10, 2026");
    expect(html).toContain("/shop?collection=burgundy");
    expect(html).not.toContain("data-rail-copy");
  });
  it("renders two offers without carousel duplicates and preserves product targets", () => {
    const html = renderToStaticMarkup(
      createElement(HomeOffers, {
        offers: [
          offer,
          {
            ...offer,
            id: "offer-2",
            name: "White circles",
            targetType: "product",
            targetSlug: "white-circles",
          },
        ],
      }),
    );
    expect(html).toContain('data-offer-layout="pair"');
    expect(html.match(/data-cinematic-card/g)).toHaveLength(2);
    expect(html).toContain("/products/white-circles");
    expect(html).not.toContain("data-rail-copy");
  });
});
