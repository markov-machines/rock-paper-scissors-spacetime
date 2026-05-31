import { addCredits, canAfford, credit, formatCredit, subtractCredits, sumCredits } from "./credits";
import { objectLabel, winningObject } from "./rps";
import type {
  GameState,
  PlacementOrder,
  PlacementRequest,
  PlacementResolution,
  PlayerId,
  TileId,
  TileState,
  ValidationResult,
} from "./types";

let nextOrderId = 1;

export const resetOrderIdsForTests = (): void => {
  nextOrderId = 1;
};

export const placementCost = (deferral: number) => credit(1, deferral + 1);

const orderId = (turn: number): string => `order-${turn}-${nextOrderId++}`;

export const validatePlacement = (
  state: GameState,
  declarations: PlacementOrder[],
  request: PlacementRequest,
): ValidationResult => {
  const player = state.players.find((candidate) => candidate.id === request.playerId);
  if (!player) {
    return { ok: false, reason: "Choose a valid player." };
  }
  if (!state.tiles[request.tileId]) {
    return { ok: false, reason: "Choose a valid tile." };
  }
  if (!Number.isInteger(request.deferral) || request.deferral < 0 || request.deferral > state.config.maxDeferral) {
    return { ok: false, reason: `Deferral must be between 0 and ${state.config.maxDeferral}.` };
  }

  const resolveTurn = state.turn + request.deferral;
  const duplicate = [...state.pendingOrders, ...declarations].some(
    (order) =>
      order.playerId === request.playerId &&
      order.tileId === request.tileId &&
      order.resolveTurn === resolveTurn,
  );
  if (duplicate) {
    return { ok: false, reason: "That player already has an order for this tile on that resolve turn." };
  }

  const cost = placementCost(request.deferral);
  const declaredSpend = sumCredits(
    declarations.filter((order) => order.playerId === request.playerId).map((order) => order.cost),
  );
  const totalSpend = addCredits(declaredSpend, cost);
  if (!canAfford(player.creditBalance, totalSpend)) {
    return {
      ok: false,
      reason: `Player cannot afford that order. Available: ${formatCredit(player.creditBalance)}.`,
    };
  }

  return {
    ok: true,
    order: {
      id: orderId(state.turn),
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

const cloneTiles = (tiles: Record<TileId, TileState>): Record<TileId, TileState> =>
  Object.fromEntries(Object.entries(tiles).map(([id, tile]) => [id, { ...tile }]));

export const resolvePlacements = (
  state: GameState,
  orders: PlacementOrder[],
): PlacementResolution => {
  const tiles = cloneTiles(state.tiles);
  const events: string[] = [];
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
      events.push(
        `${playerName(state, order.playerId)} placed ${objectLabel(order.object)} at ${targetId}.`,
      );
      continue;
    }

    if (uniqueObjects.length === 1) {
      events.push(`${targetId} stayed unchanged because all resolving placements matched.`);
      continue;
    }

    if (uniqueObjects.length === 3) {
      events.push(`${targetId} stayed unchanged because rock, paper, and scissors cancelled.`);
      continue;
    }

    const winnerObject = winningObject(uniqueObjects[0], uniqueObjects[1]);
    if (!winnerObject) {
      events.push(`${targetId} stayed unchanged after a placement draw.`);
      continue;
    }

    const winningOrders = tileOrders.filter((order) => order.object === winnerObject);
    const winningPlayers = Array.from(new Set(winningOrders.map((order) => order.playerId)));
    if (winningPlayers.length !== 1) {
      events.push(`${targetId} stayed unchanged because multiple players tied on ${winnerObject}.`);
      continue;
    }

    const winner = winningPlayers[0];
    tiles[targetId] = { ...target, owner: winner, object: winnerObject };
    events.push(`${playerName(state, winner)} won ${targetId} with ${objectLabel(winnerObject)}.`);
  }

  return { tiles, events };
};
