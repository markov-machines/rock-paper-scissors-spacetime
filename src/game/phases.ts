import { addCredits, formatCredit } from "./credits";
import { countOwnedTiles } from "./map";
import { spendOrderCosts, resolvePlacements } from "./placements";
import { resolveAutomata } from "./automata";
import { makeEvents } from "./state";
import type {
  AutomataReveal,
  GameEventSpec,
  GameState,
  PlacementOrder,
  PlacementReveal,
} from "./types";

const incomeEvents = (state: GameState): GameEventSpec[] =>
  state.players
    .filter((player) => countOwnedTiles(state.tiles, player.id) > 0)
    .map((player) => ({
      kind: "income.gained",
      message: `${player.name} gained ${formatCredit(state.config.creditsPerTurn)} credit income.`,
      payload: { playerId: player.id },
    }));

export const applyTurnIncome = (state: GameState): GameState => {
  const events = incomeEvents(state);
  return {
    ...state,
    players: state.players.map((player) => {
      if (countOwnedTiles(state.tiles, player.id) === 0) {
        return player;
      }
      return {
        ...player,
        creditBalance: addCredits(player.creditBalance, state.config.creditsPerTurn),
      };
    }),
    log: [...state.log, ...makeEvents(state.turn, events, state.log.length)],
  };
};

const declarationEvents = (
  state: GameState,
  declarations: PlacementOrder[],
): GameEventSpec[] =>
  declarations.length === 0
    ? [{ kind: "order.pass", message: "All players passed." }]
    : declarations.map((order) => ({
        kind: "order.declared",
        message: `${
          state.players.find((player) => player.id === order.playerId)?.name ?? order.playerId
        } declared an order for ${order.tileId} resolving on turn ${order.resolveTurn}.`,
        payload: {
          playerId: order.playerId,
          tileId: order.tileId,
          resolveTurn: order.resolveTurn,
        },
      }));

export const resolvePlacementPhase = (
  state: GameState,
  declarations: PlacementOrder[],
): { state: GameState; reveal: PlacementReveal } => {
  const paidState = spendOrderCosts(
    {
      ...state,
      log: [
        ...state.log,
        ...makeEvents(state.turn, declarationEvents(state, declarations), state.log.length),
      ],
    },
    declarations,
  );
  const allOrders = [...paidState.pendingOrders, ...declarations];
  const resolvingOrders = allOrders.filter((order) => order.resolveTurn === paidState.turn);
  const futureOrders = allOrders.filter((order) => order.resolveTurn > paidState.turn);
  const placement = resolvePlacements(paidState, resolvingOrders);
  const placementEvents = makeEvents(paidState.turn, placement.events, paidState.log.length);
  const nextState = {
    ...paidState,
    tiles: placement.tiles,
    pendingOrders: futureOrders,
    log: [...paidState.log, ...placementEvents],
  };

  return {
    state: nextState,
    reveal: {
      turn: paidState.turn,
      resolvingOrders,
      events: placementEvents,
    },
  };
};

export const resolveAutomataPhase = (
  state: GameState,
): { state: GameState; reveal: AutomataReveal } => {
  const automata = resolveAutomata(state);
  const events = makeEvents(state.turn, automata.events, state.log.length);
  const nextState = {
    ...state,
    tiles: automata.tiles,
    log: [...state.log, ...events],
  };

  return {
    state: nextState,
    reveal: {
      turn: state.turn,
      events,
    },
  };
};

export const advanceToNextTurn = (state: GameState): GameState =>
  applyTurnIncome({
    ...state,
    turn: state.turn + 1,
  });
