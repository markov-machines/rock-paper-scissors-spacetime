import { formatCredit } from "../game/credits";
import { countOwnedTiles } from "../game/map";
import type { GameState } from "../game/types";

type PlayerPanelProps = {
  state: GameState;
};

export default function PlayerPanel({ state }: PlayerPanelProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Players</h2>
      </div>
      <div className="player-list">
        {state.players.map((player) => (
          <div className={`player-card player-${player.id}`} key={player.id}>
            <div>
              <strong>{player.name}</strong>
              <span>{countOwnedTiles(state.tiles, player.id)} tiles</span>
            </div>
            <b>{formatCredit(player.creditBalance)}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
