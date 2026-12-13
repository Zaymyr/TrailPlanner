import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProductImage } from "./ProductImage";

const product = {
  name: "Gel Citron",
  brand: "baouw",
  fuelType: "gel" as const,
  imageUrl: null as string | null,
};

describe("ProductImage", () => {
  it("renders the fuel-type fallback with the brand initial when there is no image", () => {
    const html = renderToStaticMarkup(createElement(ProductImage, { product }));
    expect(html).toContain('data-product-image="fallback"');
    expect(html).toContain("bg-amber-100/70");
    expect(html).toContain(">B</span>");
    expect(html).not.toContain("<img");
  });

  it("falls back to the product name initial without a brand", () => {
    const html = renderToStaticMarkup(createElement(ProductImage, { product: { ...product, brand: " ", name: "maurten 160" } }));
    expect(html).toContain(">M</span>");
  });

  it("renders a hidden image that fades in, on a neutral surface", () => {
    const html = renderToStaticMarkup(
      createElement(ProductImage, { product: { ...product, imageUrl: "https://cdn.example.com/gel.png" }, size: "lg" })
    );
    expect(html).toContain('data-product-image="loading"');
    expect(html).toContain('src="https://cdn.example.com/gel.png"');
    expect(html).toContain("object-contain");
    expect(html).toContain("opacity-0");
    expect(html).toContain("h-40 w-full");
  });
});
