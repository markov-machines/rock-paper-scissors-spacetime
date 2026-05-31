import { countOwnedTiles } from "./map";
import type {
  GameState,
  PlacementOrder,
  PlayerId,
  PlayerState,
  TileId,
  TileView,
} from "./types";

export const selectTileView = (state: GameState, tileId: TileId): TileView | undefined => {
  const definition = state.map.tiles[tileId];
  const occupancy = state.tiles[tileId];
  if (!definition || !occupancy) {
    return undefined;
  }
  return { ...definition, ...occupancy };
};

export const selectTileViews = (state: GameState): Record<TileId, TileView> =>
  Object.fromEntries(
    Object.keys(state.map.tiles).flatMap((tileId) => {
      const tile = selectTileView(state, tileId);
      return tile ? [[tileId, tile]] : [];
    }),
  );

export const selectOrderedTileViews = (state: GameState): TileView[] =>
  Object.values(selectTileViews(state)).sort(
    (a, b) => a.geometry.center.y - b.geometry.center.y || a.geometry.center.x - b.geometry.center.x,
  );

export const selectPendingOrdersByTile = (
  orders: PlacementOrder[],
): Map<TileId, PlacementOrder[]> => {
  const pendingByTile = new Map<TileId, PlacementOrder[]>();
  for (const order of orders) {
    pendingByTile.set(order.tileId, [...(pendingByTile.get(order.tileId) ?? []), order]);
  }
  return pendingByTile;
};

export const selectResolvingOrders = (state: GameState): PlacementOrder[] =>
  state.pendingOrders.filter((order) => order.resolveTurn === state.turn);

export const selectOwnedTileCount = (state: GameState, playerId: PlayerId): number =>
  countOwnedTiles(state.tiles, playerId);

export const selectPlayer = (
  state: GameState,
  playerId: PlayerId | null,
): PlayerState | undefined =>
  playerId ? state.players.find((player) => player.id === playerId) : undefined;

export const selectPlayerName = (
  state: GameState,
  playerId: PlayerId | null,
  fallback = "Neutral",
): string => selectPlayer(state, playerId)?.name ?? (playerId || fallback);
