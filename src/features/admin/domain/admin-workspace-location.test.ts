import { describe, expect, it } from "vitest";
import { adminListHref, adminRecordResultHref } from "./admin-workspace-location";

describe("admin workspace navigation", () => {
  it("advances only after a successful save and keeps errors on the current step", () => {
    const data = new FormData();
    data.set("next_section", "collection-photos");
    data.set("return_section", "collection-details");
    expect(adminRecordResultHref("collections", "test", "saved", "1", data)).toContain(
      "section=collection-photos",
    );
    expect(adminRecordResultHref("collections", "test", "error", "invalid", data)).toContain(
      "section=collection-details",
    );
    data.set("next_section", "https://example.com");
    expect(adminRecordResultHref("collections", "test", "saved", "1", data)).toContain(
      "section=collection-details",
    );
  });
  it("returns to the searched list and page", () => {
    expect(adminListHref("collections", "Ruby", 3)).toBe("/admin/collections?q=Ruby&page=3");
    expect(adminListHref("offers", "", 1)).toBe("/admin/offers");
  });
  it("keeps media mutations on the photo step with list context", () => {
    const data = new FormData();
    data.set("return_q", "Ruby");
    data.set("return_page", "2");
    expect(adminRecordResultHref("collections", "test", "image", "uploaded", data)).toBe(
      "/admin/collections/test?q=Ruby&page=2&image=uploaded&section=collection-photos",
    );
  });
  it("keeps publication failures in the publication step", () => {
    const data = new FormData();
    data.set("return_view", "edit");
    data.set("return_section", "offer-publish");
    expect(adminRecordResultHref("offers", "test", "error", "banner_required", data)).toContain(
      "section=offer-publish",
    );
  });
  it("keeps list reorder actions on the list", () => {
    const data = new FormData();
    data.set("return_view", "list");
    expect(adminRecordResultHref("collections", "test", "order", "updated", data)).toBe(
      "/admin/collections?order=updated",
    );
  });
  it("rejects arbitrary return locations and sections", () => {
    const data = new FormData();
    data.set("return_section", "https://example.com");
    data.set("return_page", "-1");
    expect(adminRecordResultHref("offers", "test", "created", "1", data)).toBe(
      "/admin/offers/test?created=1&section=offer-banner",
    );
    expect(adminListHref("offers", " <Ruby> ", Infinity)).toBe("/admin/offers?q=Ruby");
  });
});
