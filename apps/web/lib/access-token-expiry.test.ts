import { describe, expect, it } from "vitest";

import { readAccessTokenExpiry } from "./access-token-expiry";

const token = (payload: unknown) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

describe("readAccessTokenExpiry", () => {
  it("returns the expiry in milliseconds", () => {
    expect(readAccessTokenExpiry(token({ exp: 1_800_000_000, name: "é?>" }))).toBe(1_800_000_000_000);
  });

  it("returns null for anything that is not a JWT with an expiry", () => {
    expect(readAccessTokenExpiry("opaque")).toBeNull();
    expect(readAccessTokenExpiry("a.%%%.c")).toBeNull();
    expect(readAccessTokenExpiry(token({ sub: "u1" }))).toBeNull();
  });
});
