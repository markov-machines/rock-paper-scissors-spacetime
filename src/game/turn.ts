import { addCredits, formatCredit } from "./credits";
import { countOwnedTiles } from "./map";
import { spendOrderCosts, resolvePlacements } from "./placements";
import { resolveAutomata } from "./automata";
import { makeEvents } from "./state";
import type { GameEventSpec, GameState, PlacementOrder } from "./types";

const incomeEvents = (state: GameState): GameEventSpec[] =>
  state.players
    .filter((player) => countOwnedTiles(state.tiles, player.id) > 0)
    .map((player) => ({
      kind: "income.gained",
      message: `${player.name} gained ${formatCredit(state.config.creditsPerTurn)} credit income.`,
      payload: { playerId: player.id },
    }));

const applyIncome = (state: GameState): GameState => {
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

export const finalizeTurn = (
  state: GameState,
  declarations: PlacementOrder[],
): GameState => {
  const declarationEvents: GameEventSpec[] =
    declarations.length === 0
      ? [{ kind: "order.pass", message: "Both players passed." }]
      : declarations.map(
          (order) => ({
            kind: "order.declared",
            message: `${state.players.find((player) => player.id === order.playerId)?.name ?? order.playerId} declared an order for ${order.tileId} resolving on turn ${order.resolveTurn}.`,
            payload: {
              playerId: order.playerId,
              tileId: order.tileId,
              resolveTurn: order.resolveTurn,
            },
          }),
        );

  const paidState = spendOrderCosts({
    ...state,
    log: [...state.log, ...makeEvents(state.turn, declarationEvents, state.log.length)],
  }, declarations);
  const allOrders = [...paidState.pendingOrders, ...declarations];
  const resolvingOrders = allOrders.filter((order) => order.resolveTurn === paidState.turn);
  const futureOrders = allOrders.filter((order) => order.resolveTurn > paidState.turn);
  const placement = resolvePlacements(paidState, resolvingOrders);
  const afterPlacements = {
    ...paidState,
    tiles: placement.tiles,
    pendingOrders: futureOrders,
    log: [...paidState.log, ...makeEvents(paidState.turn, placement.events, paidState.log.length)],
  };
  const automata = resolveAutomata(afterPlacements);
  const afterAutomata = {
    ...afterPlacements,
    tiles: automata.tiles,
    log: [
      ...afterPlacements.log,
      ...makeEvents(afterPlacements.turn, automata.events, afterPlacements.log.length),
    ],
  };
  const nextTurnState = {
    ...afterAutomata,
    turn: afterAutomata.turn + 1,
  };

  return applyIncome(nextTurnState);
};
