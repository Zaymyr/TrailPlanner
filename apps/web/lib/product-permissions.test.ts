import { describe, expect, it } from "vitest";

import { canMutateProduct } from "./product-permissions";

const runner = { id: "runner-1" };
const admin = { id: "admin-1", role: "admin" };

describe("canMutateProduct", () => {
  it("lets a runner change only their own product", () => {
    expect(canMutateProduct(runner, { created_by: "runner-1", is_official: false })).toBe(true);
    expect(canMutateProduct(runner, { created_by: "runner-2", is_official: false })).toBe(false);
    expect(canMutateProduct(runner, { created_by: null, is_official: false })).toBe(false);
  });

  it("keeps official products for admins, even for the runner who created the row", () => {
    expect(canMutateProduct(runner, { created_by: null, is_official: true })).toBe(false);
    expect(canMutateProduct(runner, { created_by: "runner-1", is_official: true })).toBe(false);
    expect(canMutateProduct(admin, { created_by: null, is_official: true })).toBe(true);
  });
});
