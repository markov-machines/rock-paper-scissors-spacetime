import { describe, expect, it } from "vitest";
import { addCredits, canAfford, credit, formatCredit, subtractCredits } from "../credits";
import { placementCost } from "../placements";

describe("credits", () => {
  it("calculates immediate and deferred placement costs exactly", () => {
    expect(placementCost(0)).toEqual(credit(1));
    expect(placementCost(1)).toEqual(credit(1, 2));
    expect(placementCost(2)).toEqual(credit(1, 3));
  });

  it("spends, adds, compares, and formats rational credits", () => {
    const balance = addCredits(credit(1), credit(1, 2));
    expect(balance).toEqual(credit(3, 2));
    expect(canAfford(balance, credit(4, 3))).toBe(true);
    expect(subtractCredits(balance, credit(1, 3))).toEqual(credit(7, 6));
    expect(formatCredit(credit(7, 6))).toBe("1 1/6");
  });
});
