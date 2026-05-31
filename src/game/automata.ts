import { beats, objectLabel } from "./rps";
import type { AutomataResolution, GameState, PlayerId, TileId, TileState } from "./types";

const cloneTiles = (tiles: Record<TileId, TileState>): Record<TileId, TileState> =>
  Object.fromEntries(Object.entries(tiles).map(([id, tile]) => [id, { ...tile }]));

const majorityOwner = (owners: PlayerId[]): PlayerId | null => {
  const counts = new Map<PlayerId, number>();
  for (const owner of owners) {
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
  }
  const threshold = owners.length / 2;
  for (const [owner, count] of counts) {
    if (count > threshold) {
      return owner;
    }
  }
  return null;
};

const playerName = (state: GameState, playerId: PlayerId): string =>
  state.players.find((player) => player.id === playerId)?.name ?? playerId;

export const resolveAutomata = (state: GameState): AutomataResolution => {
  const nextTiles = cloneTiles(state.tiles);
  const events: string[] = [];

  for (const tile of Object.values(state.tiles)) {
    if (!tile.object) {
      continue;
    }

    const conqueringNeighbors = tile.neighbors
      .map((neighborId) => state.tiles[neighborId])
      .filter(
        (neighbor): neighbor is TileState =>
          Boolean(neighbor?.object && neighbor.owner && beats(neighbor.object, tile.object!)),
      );

    if (conqueringNeighbors.length === 0) {
      continue;
    }

    const [firstConqueror] = conqueringNeighbors;
    const ownerWinner = majorityOwner(conqueringNeighbors.map((neighbor) => neighbor.owner!));
    nextTiles[tile.id] = {
      ...nextTiles[tile.id],
      object: firstConqueror.object,
      owner: ownerWinner ?? tile.owner,
    };
    events.push(
      `${tile.id} became ${objectLabel(firstConqueror.object!)} by automata${
        ownerWinner ? ` for ${playerName(state, ownerWinner)}` : ""
      }.`,
    );
  }

  return { tiles: nextTiles, events };
};
