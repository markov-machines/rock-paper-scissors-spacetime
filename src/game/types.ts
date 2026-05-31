export type RpsObject = "rock" | "paper" | "scissors";
export type PlayerId = string;
export type TileId = string;

export type Credit = {
  numerator: number;
  denominator: number;
};

export type TileState = {
  id: TileId;
  x: number;
  y: number;
  owner: PlayerId | null;
  object: RpsObject | null;
  neighbors: TileId[];
};

export type PlacementOrder = {
  id: string;
  playerId: PlayerId;
  tileId: TileId;
  object: RpsObject;
  declaredTurn: number;
  resolveTurn: number;
  cost: Credit;
};

export type PlayerState = {
  id: PlayerId;
  name: string;
  creditBalance: Credit;
};

export type GameEvent = {
  id: string;
  turn: number;
  message: string;
};

export type GameConfig = {
  width: number;
  height: number;
  playerCount: number;
  startingCredits: Credit;
  creditsPerTurn: Credit;
  maxDeferral: number;
};

export type GameState = {
  turn: number;
  config: GameConfig;
  players: PlayerState[];
  tiles: Record<TileId, TileState>;
  pendingOrders: PlacementOrder[];
  log: GameEvent[];
};

export type PlacementRequest = {
  playerId: PlayerId;
  tileId: TileId;
  object: RpsObject;
  deferral: number;
};

export type ValidationResult =
  | { ok: true; order: PlacementOrder }
  | { ok: false; reason: string };

export type PlacementResolution = {
  tiles: Record<TileId, TileState>;
  events: string[];
};

export type AutomataResolution = {
  tiles: Record<TileId, TileState>;
  events: string[];
};
