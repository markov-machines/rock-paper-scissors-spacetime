import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { defaultConfig } from "../src/game/config";
import { validatePlacement } from "../src/game/placements";
import { createInitialGame } from "../src/game/state";
import {
  advanceToNextTurn as advanceEngineToNextTurn,
  resolveAutomataPhase,
  resolvePlacementPhase,
} from "../src/game/phases";
import type { GameState, PlacementOrder, RpsObject } from "../src/game/types";

const REVEAL_DELAY_MS = 5_000;
const MAX_PLAYERS = 4;
const PLAYER_COLORS = ["sage", "copper", "indigo", "plum"];

const rpsObject = v.union(v.literal("rock"), v.literal("paper"), v.literal("scissors"));

const normalizeCode = (code: string) => code.trim().toUpperCase();

const cleanName = (name: string) => {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new ConvexError("Enter a player name.");
  }
  return trimmed.slice(0, 28);
};

const hashString = (value: string): number => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const seededRandom = (seed: string) => {
  let state = hashString(seed) || 1;
  return () => {
    state = Math.imul(1664525, state) + 1013904223;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
};

const gameCode = (seed: string, attempt: number) => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = hashString(`${seed}:${attempt}`);
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += alphabet[value % alphabet.length];
    value = Math.floor(value / alphabet.length) || hashString(`${seed}:${attempt}:${index}`);
  }
  return code;
};

const getGameByCodeDoc = async (ctx: QueryCtx, code: string) =>
  await ctx.db
    .query("games")
    .withIndex("by_code", (q) => q.eq("code", normalizeCode(code)))
    .unique();

const getPlayers = async (ctx: QueryCtx, gameId: Id<"games">) =>
  await ctx.db
    .query("players")
    .withIndex("by_game", (q) => q.eq("gameId", gameId))
    .collect()
    .then((players) => players.sort((first, second) => first.seat - second.seat));

const getPlayerForToken = async (
  ctx: QueryCtx,
  gameId: Id<"games">,
  guestToken: string,
) =>
  await ctx.db
    .query("players")
    .withIndex("by_game_guest", (q) => q.eq("gameId", gameId).eq("guestToken", guestToken))
    .unique();

const getCurrentTurnOrders = async (ctx: QueryCtx, gameId: Id<"games">, turn: number) =>
  await ctx.db
    .query("orders")
    .withIndex("by_game_turn", (q) => q.eq("gameId", gameId).eq("turn", turn))
    .collect();

const orderFromDoc = (
  order: Awaited<ReturnType<typeof getCurrentTurnOrders>>[number],
): PlacementOrder => ({
  id: order._id,
  playerId: order.enginePlayerId,
  tileId: order.tileId,
  object: order.object as RpsObject,
  declaredTurn: order.turn,
  resolveTurn: order.resolveTurn,
  cost: order.cost,
});

const publicState = (state: GameState): GameState => ({
  ...state,
  pendingOrders: state.pendingOrders.map((order) => ({
    ...order,
    object: "rock",
  })),
});

const createStateForPlayers = (
  players: Awaited<ReturnType<typeof getPlayers>>,
  code: string,
): GameState => {
  const state = createInitialGame(
    { ...defaultConfig, playerCount: players.length },
    seededRandom(code),
  );
  return {
    ...state,
    players: state.players.map((player, index) => ({
      ...player,
      id: players[index]?.engineId ?? player.id,
      name: players[index]?.name ?? player.name,
    })),
  };
};

const assertOwnActivePlayer = async (
  ctx: QueryCtx,
  gameId: Id<"games">,
  guestToken: string,
) => {
  const player = await getPlayerForToken(ctx, gameId, guestToken);
  if (!player) {
    throw new ConvexError("Join this game before taking an action.");
  }
  return player;
};

const maybeEnterPlacementPhase = async (ctx: MutationCtx, gameId: Id<"games">) => {
  const game = await ctx.db.get(gameId);
  if (!game || game.status !== "active" || game.phase !== "staging") {
    return;
  }

  const players = await getPlayers(ctx, gameId);
  if (players.length < 2 || players.some((player) => player.completedTurn !== game.turn)) {
    return;
  }

  const orderDocs = await getCurrentTurnOrders(ctx, gameId, game.turn);
  const declarations = orderDocs
    .filter((order) => order.status === "staged")
    .map(orderFromDoc);
  const placement = resolvePlacementPhase(game.state as GameState, declarations);
  const nextVersion = game.phaseVersion + 1;

  await ctx.db.patch(gameId, {
    phase: "placement",
    state: placement.state,
    placementReveal: placement.reveal,
    automataReveal: undefined,
    phaseVersion: nextVersion,
  });

  await Promise.all(
    orderDocs.map((order) =>
      ctx.db.patch(order._id, {
        status: order.resolveTurn === game.turn ? "resolved" : "pending",
      }),
    ),
  );

  await ctx.scheduler.runAfter(REVEAL_DELAY_MS, internal.games.advanceToAutomata, {
    gameId,
    turn: game.turn,
    phaseVersion: nextVersion,
  });
};

export const createGame = mutation({
  args: {
    name: v.string(),
    guestToken: v.string(),
  },
  handler: async (ctx, args) => {
    const name = cleanName(args.name);
    let code = "";
    for (let attempt = 0; attempt < 20; attempt += 1) {
      code = gameCode(`${args.guestToken}:${Date.now()}`, attempt);
      const existing = await getGameByCodeDoc(ctx, code);
      if (!existing) {
        break;
      }
      code = "";
    }
    if (!code) {
      throw new ConvexError("Could not create a unique game code.");
    }

    const now = Date.now();
    const initialState = createInitialGame({ ...defaultConfig, playerCount: 2 }, seededRandom(code));
    const gameId = await ctx.db.insert("games", {
      code,
      status: "lobby",
      phase: "lobby",
      turn: 1,
      config: defaultConfig,
      state: initialState,
      phaseVersion: 1,
      joinClosed: false,
      createdAt: now,
    });
    await ctx.db.insert("players", {
      gameId,
      engineId: "p1",
      name,
      guestToken: args.guestToken,
      joinedAt: now,
      readyToStart: false,
      color: PLAYER_COLORS[0],
      seat: 1,
    });

    return { gameId, code };
  },
});

export const joinGame = mutation({
  args: {
    code: v.string(),
    name: v.string(),
    guestToken: v.string(),
  },
  handler: async (ctx, args) => {
    const game = await getGameByCodeDoc(ctx, args.code);
    if (!game) {
      throw new ConvexError("No game exists for that code.");
    }
    if (game.joinClosed || game.status !== "lobby") {
      throw new ConvexError("That game has already started.");
    }

    const existing = await getPlayerForToken(ctx, game._id, args.guestToken);
    if (existing) {
      await ctx.db.patch(existing._id, { name: cleanName(args.name) });
      return { gameId: game._id, code: game.code, playerId: existing._id };
    }

    const players = await getPlayers(ctx, game._id);
    if (players.length >= MAX_PLAYERS) {
      throw new ConvexError("That game is full.");
    }

    const seat = players.length + 1;
    const playerId = await ctx.db.insert("players", {
      gameId: game._id,
      engineId: `p${seat}`,
      name: cleanName(args.name),
      guestToken: args.guestToken,
      joinedAt: Date.now(),
      readyToStart: false,
      color: PLAYER_COLORS[seat - 1],
      seat,
    });

    return { gameId: game._id, code: game.code, playerId };
  },
});

export const getGameByCode = query({
  args: {
    code: v.string(),
    guestToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const game = await getGameByCodeDoc(ctx, args.code);
    if (!game) {
      return null;
    }
    const players = await getPlayers(ctx, game._id);
    const currentPlayer = args.guestToken
      ? await getPlayerForToken(ctx, game._id, args.guestToken)
      : null;
    const orders = await getCurrentTurnOrders(ctx, game._id, game.turn);

    return {
      game: {
        ...game,
        state: publicState(game.state as GameState),
      },
      players,
      currentPlayer,
      orders: orders.map((order) => {
        const canSeeObject =
          currentPlayer?._id === order.playerId || game.phase === "placement" || game.phase === "automata";
        return {
          ...order,
          object: canSeeObject ? order.object : null,
          hidden: !canSeeObject,
        };
      }),
      revealDelayMs: REVEAL_DELAY_MS,
    };
  },
});

export const setReadyToStart = mutation({
  args: {
    gameId: v.id("games"),
    guestToken: v.string(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    if (!game || game.status !== "lobby") {
      throw new ConvexError("This game is not in the lobby.");
    }
    const player = await assertOwnActivePlayer(ctx, args.gameId, args.guestToken);
    await ctx.db.patch(player._id, { readyToStart: true });

    const players = await getPlayers(ctx, args.gameId);
    const readyPlayers = players.map((candidate) =>
      candidate._id === player._id ? { ...candidate, readyToStart: true } : candidate,
    );
    if (readyPlayers.length >= 2 && readyPlayers.every((candidate) => candidate.readyToStart)) {
      const startedState = createStateForPlayers(readyPlayers, game.code);
      await ctx.db.patch(args.gameId, {
        status: "active",
        phase: "staging",
        joinClosed: true,
        turn: 1,
        config: startedState.config,
        state: startedState,
        placementReveal: undefined,
        automataReveal: undefined,
        startedAt: Date.now(),
        phaseVersion: game.phaseVersion + 1,
      });
    }
  },
});

export const stageOrder = mutation({
  args: {
    gameId: v.id("games"),
    guestToken: v.string(),
    tileId: v.string(),
    object: rpsObject,
    deferral: v.number(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    if (!game || game.status !== "active" || game.phase !== "staging") {
      throw new ConvexError("Orders can only be staged during the staging phase.");
    }
    const player = await assertOwnActivePlayer(ctx, args.gameId, args.guestToken);
    if (player.completedTurn === game.turn) {
      throw new ConvexError("Your orders are locked for this turn.");
    }

    const existingOrders = await getCurrentTurnOrders(ctx, args.gameId, game.turn);
    const currentPlayerOrders = existingOrders
      .filter((order) => order.playerId === player._id && order.status === "staged")
      .map(orderFromDoc);
    const result = validatePlacement(
      game.state as GameState,
      currentPlayerOrders,
      {
        playerId: player.engineId,
        tileId: args.tileId,
        object: args.object,
        deferral: args.deferral,
      },
      currentPlayerOrders.length + 1,
    );

    if (!result.ok) {
      throw new ConvexError(result.reason);
    }

    await ctx.db.insert("orders", {
      gameId: args.gameId,
      playerId: player._id,
      enginePlayerId: player.engineId,
      turn: game.turn,
      tileId: args.tileId,
      object: args.object,
      deferral: args.deferral,
      resolveTurn: result.order.resolveTurn,
      cost: result.order.cost,
      status: "staged",
      createdAt: Date.now(),
    });
  },
});

export const removeStagedOrder = mutation({
  args: {
    orderId: v.id("orders"),
    guestToken: v.string(),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order || order.status !== "staged") {
      throw new ConvexError("Choose a staged order.");
    }
    const game = await ctx.db.get(order.gameId);
    if (!game || game.phase !== "staging") {
      throw new ConvexError("Orders can only be removed during staging.");
    }
    const player = await assertOwnActivePlayer(ctx, order.gameId, args.guestToken);
    if (player._id !== order.playerId || player.completedTurn === game.turn) {
      throw new ConvexError("That order is locked.");
    }
    await ctx.db.delete(order._id);
  },
});

export const completeTurn = mutation({
  args: {
    gameId: v.id("games"),
    guestToken: v.string(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    if (!game || game.status !== "active" || game.phase !== "staging") {
      throw new ConvexError("This turn is not accepting orders.");
    }
    const player = await assertOwnActivePlayer(ctx, args.gameId, args.guestToken);
    await ctx.db.patch(player._id, { completedTurn: game.turn });
    await maybeEnterPlacementPhase(ctx, args.gameId);
  },
});

export const advanceToAutomata = internalMutation({
  args: {
    gameId: v.id("games"),
    turn: v.number(),
    phaseVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    if (
      !game ||
      game.phase !== "placement" ||
      game.turn !== args.turn ||
      game.phaseVersion !== args.phaseVersion
    ) {
      return;
    }

    const automata = resolveAutomataPhase(game.state as GameState);
    const nextVersion = game.phaseVersion + 1;
    await ctx.db.patch(args.gameId, {
      phase: "automata",
      state: automata.state,
      automataReveal: automata.reveal,
      phaseVersion: nextVersion,
    });
    await ctx.scheduler.runAfter(REVEAL_DELAY_MS, internal.games.advanceToNextTurn, {
      gameId: args.gameId,
      turn: args.turn,
      phaseVersion: nextVersion,
    });
  },
});

export const advanceToNextTurn = internalMutation({
  args: {
    gameId: v.id("games"),
    turn: v.number(),
    phaseVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    if (
      !game ||
      game.phase !== "automata" ||
      game.turn !== args.turn ||
      game.phaseVersion !== args.phaseVersion
    ) {
      return;
    }

    const nextState = advanceEngineToNextTurn(game.state as GameState);
    const players = await getPlayers(ctx, args.gameId);
    await Promise.all(
      players.map((player) => ctx.db.patch(player._id, { completedTurn: undefined })),
    );
    await ctx.db.patch(args.gameId, {
      phase: "staging",
      turn: nextState.turn,
      state: nextState,
      placementReveal: undefined,
      automataReveal: undefined,
      phaseVersion: game.phaseVersion + 1,
    });
  },
});
