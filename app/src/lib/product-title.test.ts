import { describe, expect, it } from "vitest";
import { withoutShopName } from "./product-title";

describe("withoutShopName", () => {
  const power = "https://www.power.dk/gaming/gta-vi-ps5/p-4308117/";

  it("removes the shop's own name or address from the end", () => {
    expect(withoutShopName("GTA VI (PS5) - POWER.dk", power)).toBe("GTA VI (PS5)");
    expect(withoutShopName("GTA VI (PS5) | Power", power)).toBe("GTA VI (PS5)");
    expect(withoutShopName("Kaffe - mørk – Min Butik", "https://shop.example.dk/p", "Min Butik")).toBe("Kaffe - mørk");
  });

  it("leaves everything else alone", () => {
    for (const title of ["GTA VI - PlayStation 5", "Power - Greatest Hits", "POWER.dk", "Sony WH-1000XM5"]) {
      expect(withoutShopName(title, power)).toBe(title);
    }
    expect(withoutShopName("GTA VI - POWER.dk", null)).toBe("GTA VI - POWER.dk");
  });
});
