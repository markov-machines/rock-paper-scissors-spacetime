import { credit, formatCredit, sumCredits } from "../game/credits";
import type { GameConfig, GameState, MapKind, PlacementOrder } from "../game/types";

type SetupDraft = {
  mapKind: MapKind;
  width: number;
  height: number;
  sideLength: number;
  startingCredits: number;
  creditsPerTurn: number;
  maxDeferral: number;
};

type ControlPanelProps = {
  state: GameState;
  declarations: PlacementOrder[];
  selectedTileId: string;
  selectedPlayerId: string;
  setupDraft: SetupDraft;
  onSelectedPlayerId: (playerId: string) => void;
  onSetupDraft: (draft: SetupDraft) => void;
  onRemoveDeclaration: (orderId: string) => void;
  onFinalizeTurn: () => void;
  onReset: (config?: Partial<GameConfig>) => void;
};

const declarationsForPlayer = (declarations: PlacementOrder[], playerId: string) =>
  declarations.filter((order) => order.playerId === playerId);

export default function ControlPanel({
  state,
  declarations,
  selectedTileId,
  selectedPlayerId,
  setupDraft,
  onSelectedPlayerId,
  onSetupDraft,
  onRemoveDeclaration,
  onFinalizeTurn,
  onReset,
}: ControlPanelProps) {
  const selectedPlayer = state.players.find((player) => player.id === selectedPlayerId);
  const usesSideLength = setupDraft.mapKind === "triangle" || setupDraft.mapKind === "hexagon";

  return (
    <aside className="control-stack">
      <section className="panel">
        <div className="panel-header">
          <h2>Turn {state.turn}</h2>
          <span>{state.pendingOrders.length} pending</span>
        </div>

        <label>
          Player
          <select value={selectedPlayerId} onChange={(event) => onSelectedPlayerId(event.target.value)}>
            {state.players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>

        <div className="selection-summary">
          <div>
            <span>Active player</span>
            <strong>{selectedPlayer?.name ?? selectedPlayerId}</strong>
          </div>
          <div>
            <span>Selected tile</span>
            <strong>{selectedTileId}</strong>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Hidden Declarations</h2>
          <span aria-label={`${declarations.length} hidden declarations`}>{declarations.length}</span>
        </div>
        <div className="hidden-list">
          {state.players.map((player) => {
            const playerDeclarations = declarationsForPlayer(declarations, player.id);
            return (
              <div key={player.id}>
                <span>{player.name}</span>
                <strong>
                  {playerDeclarations.length} order{playerDeclarations.length === 1 ? "" : "s"}
                </strong>
                <span>{formatCredit(sumCredits(playerDeclarations.map((order) => order.cost)))}</span>
              </div>
            );
          })}
        </div>
        {declarations.length > 0 ? (
          <div className="declaration-actions">
            {declarations.map((order) => (
              <button key={order.id} type="button" onClick={() => onRemoveDeclaration(order.id)}>
                Remove hidden {order.id}
              </button>
            ))}
          </div>
        ) : null}
        <button className="primary-action" type="button" onClick={onFinalizeTurn}>
          Reveal And Resolve
        </button>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>New Game</h2>
        </div>
        <div className="setup-grid">
          <label>
            Map
            <select
              value={setupDraft.mapKind}
              onChange={(event) =>
                onSetupDraft({ ...setupDraft, mapKind: event.target.value as MapKind })
              }
            >
              <option value="square">Square</option>
              <option value="triangle">Triangle</option>
              <option value="hexagon">Hexagon</option>
            </select>
          </label>
          {usesSideLength ? (
            <label>
              Side length
              <input
                min={2}
                max={8}
                type="number"
                value={setupDraft.sideLength}
                onChange={(event) =>
                  onSetupDraft({ ...setupDraft, sideLength: Number(event.target.value) })
                }
              />
            </label>
          ) : (
            <>
              <label>
                Width
                <input
                  min={2}
                  max={8}
                  type="number"
                  value={setupDraft.width}
                  onChange={(event) => onSetupDraft({ ...setupDraft, width: Number(event.target.value) })}
                />
              </label>
              <label>
                Height
                <input
                  min={2}
                  max={8}
                  type="number"
                  value={setupDraft.height}
                  onChange={(event) => onSetupDraft({ ...setupDraft, height: Number(event.target.value) })}
                />
              </label>
            </>
          )}
          <label>
            Start
            <input
              min={0}
              max={12}
              type="number"
              value={setupDraft.startingCredits}
              onChange={(event) =>
                onSetupDraft({ ...setupDraft, startingCredits: Number(event.target.value) })
              }
            />
          </label>
          <label>
            Income
            <input
              min={0}
              max={12}
              type="number"
              value={setupDraft.creditsPerTurn}
              onChange={(event) =>
                onSetupDraft({ ...setupDraft, creditsPerTurn: Number(event.target.value) })
              }
            />
          </label>
          <label>
            Max delay
            <input
              min={0}
              max={5}
              type="number"
              value={setupDraft.maxDeferral}
              onChange={(event) => onSetupDraft({ ...setupDraft, maxDeferral: Number(event.target.value) })}
            />
          </label>
        </div>
        <button className="secondary-action" type="button" onClick={() => onReset()}>
          Reset Current
        </button>
        <button
          className="secondary-action"
          type="button"
          onClick={() =>
            onReset({
              mapKind: setupDraft.mapKind,
              width: setupDraft.width,
              height: setupDraft.height,
              sideLength: setupDraft.sideLength,
              startingCredits: credit(Math.max(0, Math.round(setupDraft.startingCredits))),
              creditsPerTurn: credit(Math.max(0, Math.round(setupDraft.creditsPerTurn))),
              maxDeferral: setupDraft.maxDeferral,
            })
          }
        >
          Start Configured
        </button>
      </section>
    </aside>
  );
}
