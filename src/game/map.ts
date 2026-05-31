import type { TileId, TileState } from "./types";

export const tileId = (x: number, y: number): TileId => `${x},${y}`;

export const generateSquareGrid = (width: number, height: number): Record<TileId, TileState> => {
  const tiles: Record<TileId, TileState> = {};

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const neighbors = [
        [x, y - 1],
        [x + 1, y],
        [x, y + 1],
        [x - 1, y],
      ]
        .filter(([nx, ny]) => nx >= 0 && nx < width && ny >= 0 && ny < height)
        .map(([nx, ny]) => tileId(nx, ny));

      tiles[tileId(x, y)] = {
        id: tileId(x, y),
        x,
        y,
        owner: null,
        object: null,
        neighbors,
      };
    }
  }

  return tiles;
};

export const countOwnedTiles = (
  tiles: Record<TileId, TileState>,
  playerId: string,
): number => Object.values(tiles).filter((tile) => tile.owner === playerId).length;
