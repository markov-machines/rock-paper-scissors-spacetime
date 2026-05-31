import { normalizeConfig } from "./config";
import { generateTileMap } from "./map";
import { objectLabel, rpsObjects } from "./rps";
import type {
  GameConfig,
  GameEvent,
  GameEventSpec,
  GameState,
  PlayerState,
  TileId,
  TileOccupancy,
} from "./types";

type RandomSource = () => number;

const toEventSpec = (event: GameEventSpec | string): GameEventSpec =>
  typeof event === "string" ? { kind: "placement.draw", message: event } : event;

const event = (turn: number, spec: GameEventSpec, index: number): GameEvent => ({
  id: `event-${turn}-${index}`,
  turn,
  kind: spec.kind,
  message: spec.message,
  payload: spec.payload,
});

export const createPlayers = (config: GameConfig): PlayerState[] =>
  Array.from({ length: config.playerCount }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Player ${index + 1}`,
    creditBalance: config.startingCredits,
  }));

const randomIndex = (length: number, random: RandomSource): number =>
  Math.min(length - 1, Math.floor(random() * length));

const seedTwoPlayerStarts = (
  tiles: Record<TileId, TileOccupancy>,
  players: PlayerState[],
  startTileIds: TileId[],
  random: RandomSource,
): { tiles: Record<TileId, TileOccupancy>; events: GameEventSpec[] } => {
  if (players.length !== 2) {
    return { tiles, events: [] };
  }

  const seededTiles = { ...tiles };
  const availableStarts = [...startTileIds];
  const events = players.map((player) => {
    const startIndex = randomIndex(availableStarts.length, random);
    const startTileId = availableStarts.splice(startIndex, 1)[0];
    const object = rpsObjects[randomIndex(rpsObjects.length, random)];

    seededTiles[startTileId] = {
      ...seededTiles[startTileId],
      owner: player.id,
      object,
    };

    return {
      kind: "player.started" as const,
      message: `${player.name} started with ${objectLabel(object)} at ${startTileId}.`,
      payload: { playerId: player.id, tileId: startTileId, object },
    };
  });

  return { tiles: seededTiles, events };
};

const mapStartedEvent = (config: GameConfig, mapName: string): GameEventSpec => {
  if (config.mapKind === "square") {
    return {
      kind: "game.started",
      message: `Game started on a ${mapName.toLowerCase()} ${config.width}x${config.height} map.`,
      payload: { mapKind: config.mapKind, width: config.width, height: config.height },
    };
  }

  return {
    kind: "game.started",
    message: `Game started on a ${mapName.toLowerCase()} side ${config.sideLength} map.`,
    payload: { mapKind: config.mapKind, sideLength: config.sideLength },
  };
};

export const createInitialGame = (
  inputConfig: Partial<GameConfig> = {},
  random: RandomSource = Math.random,
): GameState => {
  const config = normalizeConfig(inputConfig);
  const players = createPlayers(config);
  const tileMap = generateTileMap(config);
  const seeded = seedTwoPlayerStarts(tileMap.tiles, players, tileMap.map.startTileIds, random);
  return {
    turn: 1,
    config,
    map: tileMap.map,
    players,
    tiles: seeded.tiles,
    pendingOrders: [],
    log: [
      event(1, mapStartedEvent(config, tileMap.map.name), 0),
      ...makeEvents(1, seeded.events, 1),
    ],
  };
};

export const makeEvents = (
  turn: number,
  specs: Array<GameEventSpec | string>,
  offset = 0,
): GameEvent[] => specs.map((spec, index) => event(turn, toEventSpec(spec), offset + index));
