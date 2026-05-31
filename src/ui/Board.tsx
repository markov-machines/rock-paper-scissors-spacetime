import type { GameState, PlacementOrder, TileId } from "../game/types";
import Tile from "./Tile";

type BoardProps = {
  state: GameState;
  selectedTileId: TileId;
  onSelectTile: (tileId: TileId) => void;
};

export default function Board({ state, selectedTileId, onSelectTile }: BoardProps) {
  const tiles = Object.values(state.tiles).sort((a, b) => a.y - b.y || a.x - b.x);
  const pendingByTile = new Map<TileId, PlacementOrder[]>();
  for (const order of state.pendingOrders) {
    pendingByTile.set(order.tileId, [...(pendingByTile.get(order.tileId) ?? []), order]);
  }

  return (
    <section className="board-shell" aria-label="Game board">
      <div
        className="board-grid"
        style={{ gridTemplateColumns: `repeat(${state.config.width}, minmax(4.8rem, 1fr))` }}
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
      </div>
    </section>
  );
}
