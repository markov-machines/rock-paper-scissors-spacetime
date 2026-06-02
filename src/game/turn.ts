import { advanceToNextTurn, resolveAutomataPhase, resolvePlacementPhase } from "./phases";
import type { GameState, PlacementOrder } from "./types";

export const finalizeTurn = (
  state: GameState,
  declarations: PlacementOrder[],
): GameState => {
  const placement = resolvePlacementPhase(state, declarations);
  const automata = resolveAutomataPhase(placement.state);
  return advanceToNextTurn(automata.state);
};
