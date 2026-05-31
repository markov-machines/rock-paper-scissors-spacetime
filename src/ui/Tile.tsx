import type { KeyboardEvent } from "react";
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

const polygonPoints = (tile: TileState): string =>
  tile.geometry.points.map((point) => `${point.x},${point.y}`).join(" ");

const pendingLabel = (pendingOrders: PlacementOrder[], currentTurn: number): string =>
  pendingOrders
    .map((order) => {
      const remaining = Math.max(0, order.resolveTurn - currentTurn);
      return remaining === 0 ? "now" : `+${remaining}`;
    })
    .join(" ");

const tileDisplayId = (tileId: string): string => tileId.replace(/^tri:/, "t").replace(/^hex:/, "h");

export default function Tile({ tile, players, pendingOrders, currentTurn, selected, onSelect }: TileProps) {
  const ownerName = playerShortName(players, tile.owner);
  const objectName = tile.object ?? "empty";
  const center = tile.geometry.center;
  const compact = tile.geometry.points.length <= 3;
  const select = () => onSelect(tile.id);
  const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    select();
  };

  return (
    <g
      aria-label={`Tile ${tile.id}, ${objectName}, ${ownerName}`}
      aria-pressed={selected}
      className={`tile owner-${tile.owner ?? "neutral"}${compact ? " tile-compact" : ""}${
        selected ? " tile-selected" : ""
      }`}
      onClick={select}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
    >
      <polygon className="tile-shape" points={polygonPoints(tile)} />
      {!compact ? (
        <text className="tile-coordinate" textAnchor="middle" x={center.x} y={center.y - 0.21}>
          {tileDisplayId(tile.id)}
        </text>
      ) : null}
      <text className="tile-object" textAnchor="middle" x={center.x} y={compact ? center.y + 0.02 : center.y + 0.04}>
        {objectInitial(tile.object)}
      </text>
      {!compact || tile.owner ? (
        <text className="tile-owner" textAnchor="middle" x={center.x} y={compact ? center.y + 0.18 : center.y + 0.25}>
          {ownerName}
        </text>
      ) : null}
      {pendingOrders.length > 0 ? (
        <text
          aria-label={`${pendingOrders.length} pending orders`}
          className="tile-markers"
          textAnchor="middle"
          x={center.x}
          y={compact ? center.y - 0.15 : center.y + 0.41}
        >
          {pendingLabel(pendingOrders, currentTurn)}
        </text>
      ) : null}
    </g>
  );
}
