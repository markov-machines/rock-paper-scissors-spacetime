import { selectOrderedTileViews, selectPendingOrdersByTile } from "../game/selectors";
import type { GameState, TileId } from "../game/types";
import Tile from "./Tile";

type BoardProps = {
  state: GameState;
  selectedTileId: TileId;
  onSelectTile: (tileId: TileId) => void;
};

export default function Board({ state, selectedTileId, onSelectTile }: BoardProps) {
  const tiles = selectOrderedTileViews(state);
  const pendingByTile = selectPendingOrdersByTile(state.pendingOrders);

  const padding = 0.16;
  const bounds = state.map.bounds;
  const mapWidth = bounds.maxX - bounds.minX;
  const mapHeight = bounds.maxY - bounds.minY;
  const viewBox = [
    bounds.minX - padding,
    bounds.minY - padding,
    mapWidth + padding * 2,
    mapHeight + padding * 2,
  ].join(" ");

  return (
    <section className="board-shell" aria-label="Game board">
      <svg
        aria-label={`${state.map.name} map`}
        className="board-map"
        role="img"
        style={{ aspectRatio: `${mapWidth + padding * 2} / ${mapHeight + padding * 2}` }}
        viewBox={viewBox}
      >
        {tiles.map((tile) => (
          <Tile
            key={tile.id}
            tile={tile}
            players={state.players}
            pendingOrders={pendingByTile.get(tile.id) ?? []}
            currentTurn={state.turn}
            selected={selectedTileId === tile.id}
            onSelect={onSelectTile}
          />
        ))}
      </svg>
    </section>
  );
}
