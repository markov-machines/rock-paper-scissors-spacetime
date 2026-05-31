import { useCallback, useEffect, useMemo, useState } from "react";
import Board from "./ui/Board";
import ControlPanel from "./ui/ControlPanel";
import EventLog from "./ui/EventLog";
import PlacementModal from "./ui/PlacementModal";
import PlayerPanel from "./ui/PlayerPanel";
import { defaultConfig } from "./game/config";
import { validatePlacement } from "./game/placements";
import { createInitialGame } from "./game/state";
import { finalizeTurn } from "./game/turn";
import type { GameConfig, PlacementOrder, PlacementRequest, RpsObject, TileId } from "./game/types";

type SetupDraft = {
  width: number;
  height: number;
  startingCredits: number;
  creditsPerTurn: number;
  maxDeferral: number;
};

const configToDraft = (config: GameConfig): SetupDraft => ({
  width: config.width,
  height: config.height,
  startingCredits: config.startingCredits.numerator / config.startingCredits.denominator,
  creditsPerTurn: config.creditsPerTurn.numerator / config.creditsPerTurn.denominator,
  maxDeferral: config.maxDeferral,
});

export default function App() {
  const [state, setState] = useState(() => createInitialGame());
  const [declarations, setDeclarations] = useState<PlacementOrder[]>([]);
  const [selectedTileId, setSelectedTileId] = useState<TileId>("0,0");
  const [selectedPlayerId, setSelectedPlayerId] = useState("p1");
  const [selectedObject, setSelectedObject] = useState<RpsObject>("rock");
  const [selectedDeferral, setSelectedDeferral] = useState(0);
  const [setupDraft, setSetupDraft] = useState<SetupDraft>(() => configToDraft(defaultConfig));
  const [validationMessage, setValidationMessage] = useState("");
  const [placementModalOpen, setPlacementModalOpen] = useState(false);

  const pendingResolvingNow = useMemo(
    () => state.pendingOrders.filter((order) => order.resolveTurn === state.turn).length,
    [state.pendingOrders, state.turn],
  );

  useEffect(() => {
    const ignoreHotkeyTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      return ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (!/^[1-9]$/.test(event.key) || ignoreHotkeyTarget(event.target)) {
        return;
      }

      const player = state.players[Number(event.key) - 1];
      if (!player) {
        return;
      }

      setSelectedPlayerId(player.id);
      setValidationMessage("");
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state.players]);

  const selectedTile = state.tiles[selectedTileId];

  const openPlacementModal = useCallback((tileId: TileId) => {
    setSelectedTileId(tileId);
    setValidationMessage("");
    setPlacementModalOpen(true);
  }, []);

  const closePlacementModal = useCallback(() => {
    setPlacementModalOpen(false);
    setValidationMessage("");
  }, []);

  const declarePlacement = (request: PlacementRequest): boolean => {
    const result = validatePlacement(state, declarations, request);
    if (!result.ok) {
      setValidationMessage(result.reason);
      return false;
    }
    setDeclarations((current) => [...current, result.order]);
    setValidationMessage("Hidden order added.");
    return true;
  };

  const reset = (config?: Partial<GameConfig>) => {
    const nextConfig = config ?? state.config;
    const next = createInitialGame(nextConfig);
    setState(next);
    setDeclarations([]);
    setSelectedTileId("0,0");
    setSelectedPlayerId("p1");
    setSelectedObject("rock");
    setSelectedDeferral(0);
    setSetupDraft(configToDraft(next.config));
    setValidationMessage("");
    setPlacementModalOpen(false);
  };

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p>Local hotseat prototype</p>
          <h1>Rock Paper Scissors Spacetime</h1>
        </div>
        <div className="turn-chip">
          <span>Turn {state.turn}</span>
          <strong>{pendingResolvingNow} resolving now</strong>
        </div>
      </header>

      <section className="game-layout">
        <div className="main-column">
          <Board state={state} selectedTileId={selectedTileId} onSelectTile={openPlacementModal} />
          <PlayerPanel state={state} />
        </div>
        <ControlPanel
          state={state}
          declarations={declarations}
          selectedTileId={selectedTileId}
          selectedPlayerId={selectedPlayerId}
          setupDraft={setupDraft}
          onSelectedPlayerId={setSelectedPlayerId}
          onSetupDraft={setSetupDraft}
          onRemoveDeclaration={(orderId) => {
            setDeclarations((current) => current.filter((order) => order.id !== orderId));
            setValidationMessage("");
          }}
          onFinalizeTurn={() => {
            setState((current) => finalizeTurn(current, declarations));
            setDeclarations([]);
            setValidationMessage("Declarations revealed and turn resolved.");
          }}
          onReset={reset}
        />
      </section>

      <PlacementModal
        isOpen={placementModalOpen}
        tile={selectedTile}
        state={state}
        selectedPlayerId={selectedPlayerId}
        selectedObject={selectedObject}
        selectedDeferral={selectedDeferral}
        validationMessage={validationMessage}
        onSelectedObject={setSelectedObject}
        onSelectedDeferral={setSelectedDeferral}
        onDeclare={(request) => {
          if (declarePlacement(request)) {
            setPlacementModalOpen(false);
          }
        }}
        onClose={closePlacementModal}
      />

      <EventLog events={state.log} />
    </main>
  );
}
