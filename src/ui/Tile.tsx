import type { PlacementOrder, PlayerState, TileState } from "../game/types";

type TileProps = {
  tile: TileState;
  players: PlayerState[];
  pendingOrders: PlacementOrder[];
  currentTurn: number;
  selected: boolean;
  onSelect: (tileId: string) => void;
};

const objectInitial = (object: TileState["object"]): string => {
  if (!object) {
    return "-";
  }
  return object.charAt(0).toUpperCase();
};

const playerShortName = (players: PlayerState[], playerId: string | null): string =>
  players.find((player) => player.id === playerId)?.name.replace("Player ", "P") ?? "Neutral";

export default function Tile({ tile, players, pendingOrders, currentTurn, selected, onSelect }: TileProps) {
  const ownerName = playerShortName(players, tile.owner);
  const objectName = tile.object ?? "empty";

  return (
    <button
      className={`tile owner-${tile.owner ?? "neutral"}${selected ? " tile-selected" : ""}`}
      type="button"
      onClick={() => onSelect(tile.id)}
      aria-pressed={selected}
      aria-label={`Tile ${tile.id}, ${objectName}, ${ownerName}`}
    >
      <span className="tile-coordinate">{tile.id}</span>
      <span className="tile-object">{objectInitial(tile.object)}</span>
      <span className="tile-owner">{ownerName}</span>
      {pendingOrders.length > 0 ? (
        <span className="tile-markers" aria-label={`${pendingOrders.length} pending orders`}>
          {pendingOrders.map((order) => {
            const remaining = Math.max(0, order.resolveTurn - currentTurn);
            const countdown = remaining === 0 ? "now" : `+${remaining}`;
            return (
              <span className={`marker marker-${order.playerId}`} key={order.id}>
                {playerShortName(players, order.playerId)} {countdown}
              </span>
            );
          })}
        </span>
      ) : null}
    </button>
  );
}
