export type RpsObject = "rock" | "paper" | "scissors";
export type PlayerId = string;
export type TileId = string;
export type BuiltInMapKind = "square" | "triangle" | "hexagon";
export type MapKind = BuiltInMapKind | (string & {});

export type Point = {
  x: number;
  y: number;
};

export type TileGeometry = {
  center: Point;
  points: Point[];
};

export type MapBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type Credit = {
  numerator: number;
  denominator: number;
};

export type TileDefinition = {
  id: TileId;
  x: number;
  y: number;
  neighbors: TileId[];
  geometry: TileGeometry;
};

export type TileOccupancy = {
  id: TileId;
  owner: PlayerId | null;
  object: RpsObject | null;
};

export type TileView = TileDefinition & TileOccupancy;

export type TileState = TileView;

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

export type GameEventKind =
  | "game.started"
  | "player.started"
  | "order.declared"
  | "order.pass"
  | "placement.applied"
  | "placement.draw"
  | "automata.changed"
  | "income.gained";

export type GameEventPayload = Record<string, string | number | boolean | null>;

export type GameEventSpec = {
  kind: GameEventKind;
  message: string;
  payload?: GameEventPayload;
};

export type GameEvent = {
  id: string;
  turn: number;
  kind: GameEventKind;
  message: string;
  payload?: GameEventPayload;
};

export type GameConfig = {
  mapKind: MapKind;
  width: number;
  height: number;
  sideLength: number;
  playerCount: number;
  startingCredits: Credit;
  creditsPerTurn: Credit;
  maxDeferral: number;
};

export type GameMap = {
  kind: MapKind;
  name: string;
  width: number;
  height: number;
  sideLength: number | null;
  bounds: MapBounds;
  startTileIds: TileId[];
  tiles: Record<TileId, TileDefinition>;
};

export type GameState = {
  turn: number;
  config: GameConfig;
  map: GameMap;
  players: PlayerState[];
  tiles: Record<TileId, TileOccupancy>;
  pendingOrders: PlacementOrder[];
  log: GameEvent[];
};

export type TurnPhase = "lobby" | "staging" | "placement" | "automata";

export type PlacementReveal = {
  turn: number;
  resolvingOrders: PlacementOrder[];
  events: GameEvent[];
};

export type AutomataReveal = {
  turn: number;
  events: GameEvent[];
};

export type PlacementRequest = {
  playerId: PlayerId;
  tileId: TileId;
  object: RpsObject;
  deferral: number;
};

export type ValidationResult =
  | { ok: true; order: PlacementOrder }
  | { ok: false; reason: string; error?: GameError };

export type PlacementResolution = {
  tiles: Record<TileId, TileOccupancy>;
  events: GameEventSpec[];
};

export type AutomataResolution = {
  tiles: Record<TileId, TileOccupancy>;
  events: GameEventSpec[];
};

export type GameSessionState = {
  game: GameState;
  draftOrders: PlacementOrder[];
  nextOrderSeq: number;
  lastError?: GameError;
};

export type DeclarePlacementAction = {
  type: "declare-placement";
  request: PlacementRequest;
};

export type RemoveDraftOrderAction = {
  type: "remove-draft-order";
  orderId: string;
};

export type FinalizeTurnAction = {
  type: "finalize-turn";
};

export type GameAction =
  | DeclarePlacementAction
  | RemoveDraftOrderAction
  | FinalizeTurnAction;

export type GameErrorCode =
  | "invalid-player"
  | "invalid-tile"
  | "invalid-deferral"
  | "duplicate-order"
  | "insufficient-credit"
  | "order-not-found";

export type GameError = {
  code: GameErrorCode;
  message: string;
};

export type GameActionResult =
  | { ok: true; state: GameSessionState }
  | { ok: false; state: GameSessionState; error: GameError };
