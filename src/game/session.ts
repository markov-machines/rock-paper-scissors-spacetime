import { validatePlacement } from "./placements";
import { createInitialGame } from "./state";
import { finalizeTurn } from "./turn";
import type {
  GameAction,
  GameActionResult,
  GameConfig,
  GameError,
  GameSessionState,
} from "./types";

type RandomSource = () => number;

const withError = (state: GameSessionState, error: GameError): GameActionResult => ({
  ok: false,
  state: { ...state, lastError: error },
  error,
});

const withState = (state: GameSessionState): GameActionResult => ({
  ok: true,
  state: { ...state, lastError: undefined },
});

export const createGameSession = (
  config: Partial<GameConfig> = {},
  random: RandomSource = Math.random,
): GameSessionState => ({
  game: createInitialGame(config, random),
  draftOrders: [],
  nextOrderSeq: 1,
});

export const applyGameAction = (
  session: GameSessionState,
  action: GameAction,
): GameActionResult => {
  switch (action.type) {
    case "declare-placement": {
      const result = validatePlacement(
        session.game,
        session.draftOrders,
        action.request,
        session.nextOrderSeq,
      );
      if (!result.ok) {
        return withError(session, result.error ?? { code: "invalid-tile", message: result.reason });
      }
      return withState({
        ...session,
        draftOrders: [...session.draftOrders, result.order],
        nextOrderSeq: session.nextOrderSeq + 1,
      });
    }

    case "remove-draft-order": {
      const nextDraftOrders = session.draftOrders.filter((order) => order.id !== action.orderId);
      if (nextDraftOrders.length === session.draftOrders.length) {
        return withError(session, {
          code: "order-not-found",
          message: "Choose a valid hidden order.",
        });
      }
      return withState({ ...session, draftOrders: nextDraftOrders });
    }

    case "finalize-turn":
      return withState({
        ...session,
        game: finalizeTurn(session.game, session.draftOrders),
        draftOrders: [],
      });

    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
};
