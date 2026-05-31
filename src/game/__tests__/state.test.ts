import { describe, expect, it } from "vitest";
import { credit } from "../credits";
import { createInitialGame } from "../state";

describe("initial game state", () => {
  it("seeds two-player games with random objects in distinct random corners", () => {
    const randomValues = [0.25, 0.99, 0.5, 0];
    const state = createInitialGame({}, () => randomValues.shift() ?? 0);

    expect(state.players.map((player) => player.creditBalance)).toEqual([credit(2), credit(2)]);
    expect(state.tiles["3,0"]).toMatchObject({ owner: "p1", object: "scissors" });
    expect(state.tiles["3,3"]).toMatchObject({ owner: "p2", object: "rock" });

    const ownedCorners = ["0,0", "3,0", "3,3", "0,3"].filter(
      (corner) => state.tiles[corner].owner !== null,
    );
    expect(ownedCorners).toEqual(["3,0", "3,3"]);
  });

  it("keeps three or more player starts neutral", () => {
    const state = createInitialGame({ playerCount: 3 });

    expect(Object.values(state.tiles).every((tile) => tile.owner === null && tile.object === null)).toBe(
      true,
    );
  });

  it("creates non-square configured maps through the same game state path", () => {
    const state = createInitialGame({ mapKind: "triangle", sideLength: 3 });

    expect(state.map.kind).toBe("triangle");
    expect(state.map.sideLength).toBe(3);
    expect(Object.values(state.tiles)).toHaveLength(9);
    expect(Object.values(state.map.tiles).every((tile) => tile.geometry.points.length === 3)).toBe(true);
  });
});
