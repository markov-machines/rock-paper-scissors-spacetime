import { useEffect, useRef } from "react";
import { formatCredit } from "../game/credits";
import { placementCost } from "../game/placements";
import { objectLabel, rpsObjects } from "../game/rps";
import type { GameState, PlacementRequest, RpsObject, TileState } from "../game/types";

type PlacementModalProps = {
  isOpen: boolean;
  tile: TileState | undefined;
  state: GameState;
  selectedPlayerId: string;
  selectedObject: RpsObject;
  selectedDeferral: number;
  validationMessage: string;
  onSelectedObject: (object: RpsObject) => void;
  onSelectedDeferral: (deferral: number) => void;
  onDeclare: (request: PlacementRequest) => void;
  onClose: () => void;
};

const playerName = (state: GameState, playerId: string | null): string =>
  playerId ? state.players.find((player) => player.id === playerId)?.name ?? playerId : "Neutral";

const tileObjectLabel = (object: TileState["object"]): string => (object ? objectLabel(object) : "Empty");

export default function PlacementModal({
  isOpen,
  tile,
  state,
  selectedPlayerId,
  selectedObject,
  selectedDeferral,
  validationMessage,
  onSelectedObject,
  onSelectedDeferral,
  onDeclare,
  onClose,
}: PlacementModalProps) {
  const firstObjectButtonRef = useRef<HTMLButtonElement>(null);
  const selectedPlayer = state.players.find((player) => player.id === selectedPlayerId);
  const selectedCost = placementCost(selectedDeferral);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    firstObjectButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !tile) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="placement-modal-title"
        aria-modal="true"
        className="placement-modal"
        role="dialog"
      >
        <div className="modal-header">
          <div>
            <p>Tile {tile.id}</p>
            <h2 id="placement-modal-title">Place at {tile.id}</h2>
          </div>
          <button aria-label="Close placement modal" className="icon-button" type="button" onClick={onClose}>
            X
          </button>
        </div>

        <div className="modal-meta">
          <div>
            <span>Current</span>
            <strong>
              {tileObjectLabel(tile.object)} by {playerName(state, tile.owner)}
            </strong>
          </div>
          <div>
            <span>Ordering as</span>
            <strong>{selectedPlayer?.name ?? selectedPlayerId}</strong>
          </div>
          <div>
            <span>Cost</span>
            <strong>{formatCredit(selectedCost)}</strong>
          </div>
        </div>

        <div className="modal-field">
          <span className="field-label">Object</span>
          <div className="segmented" role="group" aria-label="Object">
            {rpsObjects.map((object, index) => (
              <button
                className={selectedObject === object ? "active" : ""}
                type="button"
                key={object}
                ref={index === 0 ? firstObjectButtonRef : undefined}
                onClick={() => onSelectedObject(object)}
              >
                {objectLabel(object)}
              </button>
            ))}
          </div>
        </div>

        <label className="modal-field">
          Deferral
          <select
            value={selectedDeferral}
            onChange={(event) => onSelectedDeferral(Number(event.target.value))}
          >
            {Array.from({ length: state.config.maxDeferral + 1 }, (_, deferral) => (
              <option key={deferral} value={deferral}>
                {deferral === 0 ? "Resolve now" : `Resolve in ${deferral}`}
              </option>
            ))}
          </select>
        </label>

        {validationMessage ? <p className="validation-message">{validationMessage}</p> : null}

        <div className="modal-actions">
          <button className="secondary-action" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-action"
            type="button"
            onClick={() =>
              onDeclare({
                playerId: selectedPlayerId,
                tileId: tile.id,
                object: selectedObject,
                deferral: selectedDeferral,
              })
            }
          >
            Add Hidden Order
          </button>
        </div>
      </section>
    </div>
  );
}
