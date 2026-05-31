import { normalizeConfig } from "./config";
import { generateSquareGrid, tileId } from "./map";
import { objectLabel, rpsObjects } from "./rps";
import type { GameConfig, GameEvent, GameState, PlayerState, TileId, TileState } from "./types";

type RandomSource = () => number;

const event = (turn: number, message: string, index: number): GameEvent => ({
  id: `event-${turn}-${index}`,
  turn,
  message,
});

export const createPlayers = (config: GameConfig): PlayerState[] =>
  Array.from({ length: config.playerCount }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Player ${index + 1}`,
    creditBalance: config.startingCredits,
  }));

const randomIndex = (length: number, random: RandomSource): number =>
  Math.min(length - 1, Math.floor(random() * length));

const cornerTileIds = (config: GameConfig): TileId[] => [
  tileId(0, 0),
  tileId(config.width - 1, 0),
  tileId(config.width - 1, config.height - 1),
  tileId(0, config.height - 1),
];

const seedTwoPlayerCorners = (
  tiles: Record<TileId, TileState>,
  players: PlayerState[],
  config: GameConfig,
  random: RandomSource,
): { tiles: Record<TileId, TileState>; messages: string[] } => {
  if (players.length !== 2) {
    return { tiles, messages: [] };
  }

  const seededTiles = { ...tiles };
  const availableCorners = cornerTileIds(config);
  const messages = players.map((player) => {
    const cornerIndex = randomIndex(availableCorners.length, random);
    const corner = availableCorners.splice(cornerIndex, 1)[0];
    const object = rpsObjects[randomIndex(rpsObjects.length, random)];

    seededTiles[corner] = {
      ...seededTiles[corner],
      owner: player.id,
      object,
    };

    return `${player.name} started with ${objectLabel(object)} at ${corner}.`;
  });

  return { tiles: seededTiles, messages };
};

export const createInitialGame = (
  inputConfig: Partial<GameConfig> = {},
  random: RandomSource = Math.random,
): GameState => {
  const config = normalizeConfig(inputConfig);
  const players = createPlayers(config);
  const seeded = seedTwoPlayerCorners(generateSquareGrid(config.width, config.height), players, config, random);
  return {
    turn: 1,
    config,
    players,
    tiles: seeded.tiles,
    pendingOrders: [],
    log: [
      event(1, `Game started on a ${config.width}x${config.height} grid.`, 0),
      ...makeEvents(1, seeded.messages, 1),
    ],
  };
};

export const makeEvents = (turn: number, messages: string[], offset = 0): GameEvent[] =>
  messages.map((message, index) => event(turn, message, offset + index));
