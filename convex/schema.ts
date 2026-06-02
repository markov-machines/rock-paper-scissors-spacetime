import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const phase = v.union(
  v.literal("lobby"),
  v.literal("staging"),
  v.literal("placement"),
  v.literal("automata"),
);

const status = v.union(v.literal("lobby"), v.literal("active"));

const object = v.union(v.literal("rock"), v.literal("paper"), v.literal("scissors"));

export default defineSchema({
  games: defineTable({
    code: v.string(),
    status,
    phase,
    turn: v.number(),
    config: v.any(),
    state: v.any(),
    placementReveal: v.optional(v.any()),
    automataReveal: v.optional(v.any()),
    phaseVersion: v.number(),
    joinClosed: v.boolean(),
    createdAt: v.number(),
    startedAt: v.optional(v.number()),
  }).index("by_code", ["code"]),

  players: defineTable({
    gameId: v.id("games"),
    engineId: v.string(),
    name: v.string(),
    guestToken: v.string(),
    joinedAt: v.number(),
    readyToStart: v.boolean(),
    completedTurn: v.optional(v.number()),
    color: v.string(),
    seat: v.number(),
  })
    .index("by_game", ["gameId"])
    .index("by_game_guest", ["gameId", "guestToken"]),

  orders: defineTable({
    gameId: v.id("games"),
    playerId: v.id("players"),
    enginePlayerId: v.string(),
    turn: v.number(),
    tileId: v.string(),
    object,
    deferral: v.number(),
    resolveTurn: v.number(),
    cost: v.any(),
    status: v.union(
      v.literal("staged"),
      v.literal("pending"),
      v.literal("resolved"),
    ),
    createdAt: v.number(),
  })
    .index("by_game_turn", ["gameId", "turn"])
    .index("by_game_player_turn", ["gameId", "playerId", "turn"]),
});
