import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readLimitedBody, RequestBodyTooLarge } from "./request-body";
describe("bounded payment and checkout requests", () => {
  it("reads a body within the byte limit", async () => {
    expect(
      await readLimitedBody(
        new Request("https://example.test", { method: "POST", body: "abc" }),
        3,
      ),
    ).toBe("abc");
  });
  it("rejects forged or absent length with a streaming byte bound", async () => {
    for (const headers of [new Headers(), new Headers({ "content-length": "1" })])
      await expect(
        readLimitedBody(
          new Request("https://example.test", { method: "POST", body: "あい", headers }),
          5,
        ),
      ).rejects.toBeInstanceOf(RequestBodyTooLarge);
  });
});
