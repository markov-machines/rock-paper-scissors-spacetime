import { describe, expect, it } from "vitest";
import { credit } from "../credits";
import { createInitialGame } from "../state";
import { finalizeTurn } from "../turn";
import { validatePlacement } from "../placements";

describe("turn advancement", () => {
  it("spends declared credits, resolves immediate placements, and pays income after turn one", () => {
    const state = createInitialGame({ playerCount: 3, startingCredits: credit(1) });
    const declaration = validatePlacement(state, [], {
      playerId: "p1",
      tileId: "0,0",
      object: "rock",
      deferral: 0,
    });
    expect(declaration.ok).toBe(true);
    if (!declaration.ok) {
      throw new Error(declaration.reason);
    }

    const next = finalizeTurn(state, [declaration.order]);
    expect(next.turn).toBe(2);
    expect(next.tiles["0,0"].owner).toBe("p1");
    expect(next.players.find((player) => player.id === "p1")?.creditBalance).toEqual(credit(1));
    expect(next.players.find((player) => player.id === "p2")?.creditBalance).toEqual(credit(1));
  });

  it("keeps deferred orders public and unresolved until their resolve turn", () => {
    const state = createInitialGame({ playerCount: 3 });
    const declaration = validatePlacement(state, [], {
      playerId: "p1",
      tileId: "0,0",
      object: "paper",
      deferral: 1,
    });
    expect(declaration.ok).toBe(true);
    if (!declaration.ok) {
      throw new Error(declaration.reason);
    }

    const turnTwo = finalizeTurn(state, [declaration.order]);
    expect(turnTwo.tiles["0,0"].owner).toBeNull();
    expect(turnTwo.pendingOrders).toHaveLength(1);
    expect(turnTwo.players.find((player) => player.id === "p1")?.creditBalance).toEqual(credit(3, 2));

    const turnThree = finalizeTurn(turnTwo, []);
    expect(turnThree.tiles["0,0"].owner).toBe("p1");
    expect(turnThree.tiles["0,0"].object).toBe("paper");
    expect(turnThree.pendingOrders).toHaveLength(0);
  });

  it("does not pay income to players with zero owned tiles", () => {
    const state = createInitialGame({ playerCount: 3 });
    const next = finalizeTurn(state, []);
    expect(next.players.map((player) => player.creditBalance)).toEqual([credit(2), credit(2), credit(2)]);
  });

  it("spreads from one current-turn placement into an adjacent defeated placement", () => {
    const state = createInitialGame();
    const declarations = [
      validatePlacement(state, [], {
        playerId: "p1",
        tileId: "2,1",
        object: "rock",
        deferral: 0,
      }),
      validatePlacement(state, [], {
        playerId: "p2",
        tileId: "1,1",
        object: "scissors",
        deferral: 0,
      }),
    ];
    expect(declarations.every((declaration) => declaration.ok)).toBe(true);

    const next = finalizeTurn(
      state,
      declarations.map((declaration) => {
        if (!declaration.ok) {
          throw new Error(declaration.reason);
        }
        return declaration.order;
      }),
    );

    expect(next.tiles["1,1"].object).toBe("rock");
    expect(next.tiles["1,1"].owner).toBe("p1");
    expect(
      next.log.some((event) => event.message === "1,1 became Rock by automata for Player 1."),
    ).toBe(true);
  });
});
