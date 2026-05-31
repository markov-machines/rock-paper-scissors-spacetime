# Rock Paper Scissors Spacetime Implementation Plan

## Objective

Build a playable local prototype of Rock Paper Scissors Spacetime as a web-based TypeScript game. The first milestone is a deterministic, test-covered rules engine with a thin local hotseat UI for two players on a small square grid.

## Product Scope

### V0 Goals

- Support a 2-player local hotseat game.
- Use a parameterized square grid, defaulting to `4x4`.
- Implement simultaneous hidden placement declarations.
- Support immediate and deferred placements.
- Reveal deferred placement markers publicly while keeping their object hidden.
- Resolve placement conflicts and automata transitions according to the current rules.
- Track public credits, tile ownership counts, pending orders, and a readable event log.
- Keep configuration values parameterized for playtesting.

### Explicitly Out Of Scope For V0

- Online multiplayer.
- AI opponents.
- Fog of war.
- Hex, triangle, or heterogeneous maps.
- Formal win condition.
- Territory-based income scaling.
- User accounts, persistence, or server backend.
- Animations beyond basic state feedback.

## Current Rules Baseline

### Game Setup

- In 2-player mode, each player starts in a distinct random corner with a random object.
- In 3+ player mode, the board starts fully neutral and empty.
- Default map is a `4x4` square grid with orthogonal adjacency.
- Players start with `2` credits.
- Default player count for V0 is `2`.
- Credits are public, fractional, and carry over between turns.

### Income

- At the start of each turn after turn 1, each player gains `creditsPerTurn` if they own at least one tile.
- Default `creditsPerTurn` is `1`.
- A player with zero owned tiles receives no income.

### Placements

- A player may declare as many placements as their credit balance allows.
- Players may pass.
- A placement may target neutral, enemy-owned, or self-owned tiles.
- A successful placement sets both the tile object and tile owner.
- A failed placement leaves the tile unchanged.
- A player may not declare more than one placement for the same tile resolving on the same turn.
- All placements resolving on a turn resolve concurrently, regardless of when they were declared.

### Placement Costs

- Current-turn placement cost is `1`.
- Deferred placement cost is `1 / (deferral + 1)`.
- Default maximum deferral is `2`.

Cost examples:

- `deferral = 0`: resolves this turn, costs `1`.
- `deferral = 1`: resolves next turn, costs `1/2`.
- `deferral = 2`: resolves in two turns, costs `1/3`.

### Deferred Placement Visibility

- Deferred placements are paid when declared.
- Deferred placement markers become public when turn declarations are revealed.
- Public marker information:
  - target tile
  - owning player
  - countdown until resolution
- Hidden marker information:
  - rock, paper, or scissors object

### Placement Conflict Resolution

For each tile with resolving placements:

- If one player placed there, that player wins the placement.
- If multiple players placed only the same object, the placement is a draw and the tile is unchanged.
- If exactly two object types are present, the object that beats the other object wins.
- If exactly one player placed the winning object, that player wins the placement.
- If multiple players placed the winning object, the placement is a draw and the tile is unchanged.
- If rock, paper, and scissors are all present, the cycle cancels and the tile is unchanged.

### Automata Resolution

After placement resolution, automata runs simultaneously across occupied tiles.

For each occupied tile:

- Inspect occupied adjacent tiles.
- A conquering neighbor is a neighbor whose object beats the current tile object.
- Empty neutral neighbors do not affect automata.
- If fewer than two conquering neighbors exist, the tile does not change.
- If at least two conquering neighbors exist, the tile object changes to the conquering object.
- If one player owns more than half of the conquering neighbors, tile ownership changes to that player.
- If no player has more than half of the conquering neighbors, ownership remains unchanged.

## Technical Direction

### Stack

- Vite
- React
- TypeScript
- Vitest
- CSS modules or plain CSS for V0 styling

The app should be client-only for V0. No backend is required until networking, persistence, or account-based play becomes a concrete goal.

### Architecture

Use three layers:

1. Pure TypeScript rules engine.
2. React-facing game controller/store.
3. Presentation components.

The rules engine must not import React. This keeps it deterministic, easy to test, and reusable for future AI, networking, or simulations.

### Suggested Source Layout

```text
src/
  game/
    automata.ts
    config.ts
    credits.ts
    map.ts
    placements.ts
    state.ts
    turn.ts
    types.ts
  game/__tests__/
    automata.test.ts
    credits.test.ts
    placements.test.ts
    turn.test.ts
  ui/
    Board.tsx
    ControlPanel.tsx
    EventLog.tsx
    PlayerPanel.tsx
    Tile.tsx
  App.tsx
  main.tsx
```

### Core Data Model

```ts
type RpsObject = "rock" | "paper" | "scissors";
type PlayerId = string;
type TileId = string;

type Credit = {
  numerator: number;
  denominator: number;
};

type TileState = {
  id: TileId;
  owner: PlayerId | null;
  object: RpsObject | null;
  neighbors: TileId[];
};

type PlacementOrder = {
  id: string;
  playerId: PlayerId;
  tileId: TileId;
  object: RpsObject;
  declaredTurn: number;
  resolveTurn: number;
  cost: Credit;
};

type PlayerState = {
  id: PlayerId;
  name: string;
  creditBalance: Credit;
};

type GameState = {
  turn: number;
  config: GameConfig;
  players: PlayerState[];
  tiles: Record<TileId, TileState>;
  pendingOrders: PlacementOrder[];
  log: GameEvent[];
};
```

Credits should use exact rational arithmetic rather than floating point.

## Implementation Milestones

### Milestone 1: Project Scaffold

- Create Vite React TypeScript app.
- Add Vitest.
- Add basic lint/typecheck scripts if practical.
- Create initial source layout.
- Confirm app renders a placeholder screen.

### Milestone 2: Rules Engine

- Implement exact credit arithmetic.
- Implement square map generation.
- Implement RPS comparison helpers.
- Implement placement validation and cost calculation.
- Implement placement conflict resolution.
- Implement automata resolution.
- Implement turn advancement and income.
- Implement event log generation.

### Milestone 3: Rules Tests

Add table-driven tests for:

- Immediate and deferred placement costs.
- Credit spending and income.
- Duplicate same-player same-tile same-resolve-turn rejection.
- Same-object placement draw.
- Two-object placement winner.
- Three-object cycle cancellation.
- Multi-player winning-object tie.
- Automata threshold of at least two conquering neighbors.
- Automata ownership majority.
- Automata tied ownership preserving previous owner.
- Neutral tiles being ignored by automata.

### Milestone 4: Local Hotseat UI

- Render square board.
- Show tile owner, object, coordinate, and pending markers.
- Add player panels with public credits and tile counts.
- Add placement declaration controls:
  - selected player
  - selected tile
  - object choice
  - deferral choice
- Hide unrevealed current-turn declarations.
- Reveal declarations and resolve turn through an explicit action.
- Show event log.

### Milestone 5: Playtest Polish

- Add configurable game setup:
  - grid width
  - grid height
  - player count, starting with 2
  - starting credits
  - credits per turn
  - max deferral
- Add reset/new game.
- Improve board readability.
- Add basic validation messages.
- Add lightweight animations or highlights for changed tiles if time allows.

## Design Principles

- Keep game rules deterministic and replayable.
- Prefer explicit event logs over hidden state transitions.
- Keep economy and map parameters configurable from the start.
- Avoid backend complexity until local gameplay is proven.
- Optimize first for fast playtesting and clear debugging, not visual spectacle.

## Open Questions For Later

- Formal win condition.
- Whether future markers should ever hide player identity.
- Whether max deferral should remain `2`.
- Whether deferred placement costs need a floor or alternative curve.
- Whether owning exactly one tile should have any special vulnerability.
- Hex, triangle, and heterogeneous map support.
- Fog of war.
- Online multiplayer and simultaneous remote commitment protocol.
- AI or simulation tooling for balance exploration.
