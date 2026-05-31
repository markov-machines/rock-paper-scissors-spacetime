import { addCredits, canAfford, credit, formatCredit, subtractCredits, sumCredits } from "./credits";
import { objectLabel, winningObject } from "./rps";
import type {
  GameState,
  GameError,
  GameEventSpec,
  PlacementOrder,
  PlacementRequest,
  PlacementResolution,
  PlayerId,
  TileId,
  TileOccupancy,
  ValidationResult,
} from "./types";

export const placementCost = (deferral: number) => credit(1, deferral + 1);

export const orderId = (turn: number, sequence: number): string => `order-${turn}-${sequence}`;

const invalid = (code: GameError["code"], message: string): ValidationResult => ({
  ok: false,
  reason: message,
  error: { code, message },
});

export const validatePlacement = (
  state: GameState,
  declarations: PlacementOrder[],
  request: PlacementRequest,
  nextOrderSeq = 1,
): ValidationResult => {
  const player = state.players.find((candidate) => candidate.id === request.playerId);
  if (!player) {
    return invalid("invalid-player", "Choose a valid player.");
  }
  if (!state.map.tiles[request.tileId] || !state.tiles[request.tileId]) {
    return invalid("invalid-tile", "Choose a valid tile.");
  }
  if (!Number.isInteger(request.deferral) || request.deferral < 0 || request.deferral > state.config.maxDeferral) {
    return invalid("invalid-deferral", `Deferral must be between 0 and ${state.config.maxDeferral}.`);
  }

  const resolveTurn = state.turn + request.deferral;
  const duplicate = [...state.pendingOrders, ...declarations].some(
    (order) =>
      order.playerId === request.playerId &&
      order.tileId === request.tileId &&
      order.resolveTurn === resolveTurn,
  );
  if (duplicate) {
    return invalid(
      "duplicate-order",
      "That player already has an order for this tile on that resolve turn.",
    );
  }

  const cost = placementCost(request.deferral);
  const declaredSpend = sumCredits(
    declarations.filter((order) => order.playerId === request.playerId).map((order) => order.cost),
  );
  const totalSpend = addCredits(declaredSpend, cost);
  if (!canAfford(player.creditBalance, totalSpend)) {
    return invalid(
      "insufficient-credit",
      `Player cannot afford that order. Available: ${formatCredit(player.creditBalance)}.`,
    );
  }

  return {
    ok: true,
    order: {
      id: orderId(state.turn, nextOrderSeq),
      playerId: request.playerId,
      tileId: request.tileId,
      object: request.object,
      declaredTurn: state.turn,
      resolveTurn,
      cost,
    },
  };
};

export const spendOrderCosts = (
  state: GameState,
  declarations: PlacementOrder[],
): GameState => ({
  ...state,
  players: state.players.map((player) => {
    const spend = sumCredits(
      declarations.filter((order) => order.playerId === player.id).map((order) => order.cost),
    );
    return {
      ...player,
      creditBalance: subtractCredits(player.creditBalance, spend),
    };
  }),
});

const playerName = (state: GameState, playerId: PlayerId): string =>
  state.players.find((player) => player.id === playerId)?.name ?? playerId;

const cloneTiles = (tiles: Record<TileId, TileOccupancy>): Record<TileId, TileOccupancy> =>
  Object.fromEntries(Object.entries(tiles).map(([id, tile]) => [id, { ...tile }]));

export const resolvePlacements = (
  state: GameState,
  orders: PlacementOrder[],
): PlacementResolution => {
  const tiles = cloneTiles(state.tiles);
  const events: GameEventSpec[] = [];
  const byTile = new Map<TileId, PlacementOrder[]>();

  for (const order of orders) {
    byTile.set(order.tileId, [...(byTile.get(order.tileId) ?? []), order]);
  }

  for (const [targetId, tileOrders] of byTile) {
    const target = tiles[targetId];
    const uniqueObjects = Array.from(new Set(tileOrders.map((order) => order.object)));

    if (tileOrders.length === 1) {
      const [order] = tileOrders;
      tiles[targetId] = { ...target, owner: order.playerId, object: order.object };
      events.push({
        kind: "placement.applied",
        message: `${playerName(state, order.playerId)} placed ${objectLabel(order.object)} at ${targetId}.`,
        payload: { playerId: order.playerId, tileId: targetId, object: order.object },
      });
      continue;
    }

    if (uniqueObjects.length === 1) {
      events.push({
        kind: "placement.draw",
        message: `${targetId} stayed unchanged because all resolving placements matched.`,
        payload: { tileId: targetId, reason: "matched" },
      });
      continue;
    }

    if (uniqueObjects.length === 3) {
      events.push({
        kind: "placement.draw",
        message: `${targetId} stayed unchanged because rock, paper, and scissors cancelled.`,
        payload: { tileId: targetId, reason: "cycle" },
      });
      continue;
    }

    const winnerObject = winningObject(uniqueObjects[0], uniqueObjects[1]);
    if (!winnerObject) {
      events.push({
        kind: "placement.draw",
        message: `${targetId} stayed unchanged after a placement draw.`,
        payload: { tileId: targetId, reason: "draw" },
      });
      continue;
    }

    const winningOrders = tileOrders.filter((order) => order.object === winnerObject);
    const winningPlayers = Array.from(new Set(winningOrders.map((order) => order.playerId)));
    if (winningPlayers.length !== 1) {
      events.push({
        kind: "placement.draw",
        message: `${targetId} stayed unchanged because multiple players tied on ${winnerObject}.`,
        payload: { tileId: targetId, reason: "player-tie", object: winnerObject },
      });
      continue;
    }

    const winner = winningPlayers[0];
    tiles[targetId] = { ...target, owner: winner, object: winnerObject };
    events.push({
      kind: "placement.applied",
      message: `${playerName(state, winner)} won ${targetId} with ${objectLabel(winnerObject)}.`,
      payload: { playerId: winner, tileId: targetId, object: winnerObject },
    });
  }

  return { tiles, events };
};
