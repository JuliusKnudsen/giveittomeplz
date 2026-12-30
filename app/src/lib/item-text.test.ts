import { describe, expect, it } from "vitest";
import { amountText, parseItemText, sameUnit } from "./item-text";

describe("parseItemText", () => {
  it.each([
    ["500 g hakket oksekød", 500, "g", "hakket oksekød"],
    ["500g hakket oksekød", 500, "g", "hakket oksekød"],
    ["2 liter mælk", 2, "l", "mælk"],
    ["1,5 l cola", 1.5, "l", "cola"],
    ["en pakke smør", 1, "pk", "smør"],
    ["En halv liter fløde", 0.5, "l", "fløde"],
    ["1½ kg kartofler", 1.5, "kg", "kartofler"],
    ["1/2 kg gær", 0.5, "kg", "gær"],
    ["tre bananer", 3, null, "bananer"],
    ["to dåser flåede tomater", 2, "dåser", "flåede tomater"],
    ["2 stk. agurker", 2, "stk", "agurker"],
    ["2x rugbrød", 2, null, "rugbrød"],
    ["  3   røde  æbler ", 3, null, "røde æbler"],
  ])("splits %s", (text, quantity, unit, name) => {
    expect(parseItemText(text)).toEqual({ name, quantity, unit });
  });

  it.each(["mælk", "7up", "3-lags toiletpapir", "0,1 % mælk", "3 i 1 shampoo", "6 x 33 cl øl", "to pakker", "2 liter", "en", "0 sukker", "1.000 servietter", "ens sokker", "tonic", "1/0 øl"])(
    "keeps %s whole",
    (text) => {
      expect(parseItemText(text)).toEqual({ name: text, quantity: null, unit: null });
    },
  );

  it("knows the same unit in other words, and writes amounts the Danish way", () => {
    expect([sameUnit("L", "liter"), sameUnit("dåser", "dåse"), sameUnit(null, null), sameUnit("l", null), sameUnit("l", "dl")]).toEqual([true, true, true, false, false]);
    expect([amountText({ quantity: 1.5, unit: "l" }), amountText({ quantity: 3, unit: null }), amountText({})]).toEqual(["1,5 l", "3", ""]);
  });
});
