import { describe, expect, it } from "vitest";
import { validatePlacement } from "../placements";
import { advanceToNextTurn, resolveAutomataPhase, resolvePlacementPhase } from "../phases";
import { createInitialGame } from "../state";
import { finalizeTurn } from "../turn";

describe("turn phases", () => {
  it("matches finalizeTurn when placement, automata, and next-turn phases run in order", () => {
    const state = createInitialGame({}, () => 0.1);
    const declarations = [
      validatePlacement(state, [], {
        playerId: "p1",
        tileId: "1,1",
        object: "rock",
        deferral: 0,
      }),
      validatePlacement(state, [], {
        playerId: "p2",
        tileId: "2,1",
        object: "scissors",
        deferral: 1,
      }),
    ];

    expect(declarations.every((declaration) => declaration.ok)).toBe(true);
    const orders = declarations.map((declaration) => {
      if (!declaration.ok) {
        throw new Error(declaration.reason);
      }
      return declaration.order;
    });

    const placement = resolvePlacementPhase(state, orders);
    expect(placement.state.turn).toBe(1);
    expect(placement.reveal.resolvingOrders).toHaveLength(1);

    const automata = resolveAutomataPhase(placement.state);
    expect(automata.state.turn).toBe(1);

    const phased = advanceToNextTurn(automata.state);
    expect(phased).toEqual(finalizeTurn(state, orders));
  });
});
