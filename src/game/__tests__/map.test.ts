import { describe, expect, it } from "vitest";
import { buildPolygonMap, generateHexagonMap, generateSquareMap, generateTriangleMap } from "../map";

describe("tile maps", () => {
  it("generates square tiles with edge-derived orthogonal neighbors", () => {
    const { map, tiles } = generateSquareMap(3, 3);

    expect(map.kind).toBe("square");
    expect(Object.keys(tiles)).toHaveLength(9);
    expect(map.tiles["0,0"].geometry.points).toHaveLength(4);
    expect(map.tiles["0,0"].neighbors).toEqual(["0,1", "1,0"]);
    expect(map.tiles["1,1"].neighbors).toEqual(["0,1", "1,0", "1,2", "2,1"]);
  });

  it("generates triangle tiles with three-sided polygon geometry", () => {
    const { map, tiles } = generateTriangleMap(4);

    expect(map.kind).toBe("triangle");
    expect(map.sideLength).toBe(4);
    expect(Object.keys(tiles)).toHaveLength(16);
    expect(Object.values(map.tiles).every((tile) => tile.geometry.points.length === 3)).toBe(true);
    expect(Object.values(map.tiles).some((tile) => tile.neighbors.length === 3)).toBe(true);
    expect(map.startTileIds).toHaveLength(4);
  });

  it("generates hexagon tiles with six-neighbor interiors", () => {
    const { map, tiles } = generateHexagonMap(3);

    expect(map.kind).toBe("hexagon");
    expect(map.sideLength).toBe(3);
    expect(Object.keys(tiles)).toHaveLength(19);
    expect(Object.values(map.tiles).every((tile) => tile.geometry.points.length === 6)).toBe(true);
    expect(map.tiles["hex:0,0"].neighbors).toEqual([
      "hex:-1,0",
      "hex:-1,1",
      "hex:0,-1",
      "hex:0,1",
      "hex:1,-1",
      "hex:1,0",
    ]);
    expect(map.startTileIds).toHaveLength(4);
  });

  it("builds heterogeneous polygon maps by shared edges", () => {
    const { map, tiles } = buildPolygonMap("custom", "Custom", 2, 1, [
      {
        id: "square",
        x: 0,
        y: 0,
        points: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
          { x: 0, y: 1 },
        ],
      },
      {
        id: "triangle",
        x: 1,
        y: 0,
        points: [
          { x: 1, y: 0 },
          { x: 2, y: 0.5 },
          { x: 1, y: 1 },
        ],
      },
    ]);

    expect(map.kind).toBe("custom");
    expect(map.tiles.square.geometry.points).toHaveLength(4);
    expect(map.tiles.triangle.geometry.points).toHaveLength(3);
    expect(map.tiles.square.neighbors).toEqual(["triangle"]);
    expect(map.tiles.triangle.neighbors).toEqual(["square"]);
  });
});
