"use client";

import { useMutation, useQuery } from "convex/react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { formatCredit } from "../src/game/credits";
import { objectLabel, rpsObjects } from "../src/game/rps";
import { selectOrderedTileViews, selectTileView } from "../src/game/selectors";
import type { GameEvent, GameState, PlacementOrder, RpsObject, TileId } from "../src/game/types";
import Board from "../src/ui/Board";
import EventLog from "../src/ui/EventLog";
import PlayerPanel from "../src/ui/PlayerPanel";
import { useGuestToken } from "./useGuestToken";

type GameRoomProps = {
  code: string;
};

type PlayerDoc = {
  _id: Id<"players">;
  engineId: string;
  name: string;
  readyToStart: boolean;
  completedTurn?: number;
  color: string;
  seat: number;
};

type OrderDoc = {
  _id: Id<"orders">;
  playerId: Id<"players">;
  enginePlayerId: string;
  tileId: string;
  object: RpsObject | null;
  deferral: number;
  resolveTurn: number;
  status: "staged" | "pending" | "resolved";
  hidden: boolean;
};

type GameView = {
  game: {
    _id: Id<"games">;
    code: string;
    status: "lobby" | "active";
    phase: "lobby" | "staging" | "placement" | "automata";
    turn: number;
    state: GameState;
    placementReveal?: { turn: number; resolvingOrders: PlacementOrder[]; events: GameEvent[] };
    automataReveal?: { turn: number; events: GameEvent[] };
  };
  players: PlayerDoc[];
  currentPlayer: PlayerDoc | null;
  orders: OrderDoc[];
  revealDelayMs: number;
};

const firstTileId = (state: GameState): TileId => selectOrderedTileViews(state)[0]?.id ?? "";

const ordersByTile = (orders: PlacementOrder[]) => {
  const groups = new Map<string, PlacementOrder[]>();
  for (const order of orders) {
    groups.set(order.tileId, [...(groups.get(order.tileId) ?? []), order]);
  }
  return Array.from(groups.entries());
};

const playerName = (players: PlayerDoc[], engineId: string) =>
  players.find((player) => player.engineId === engineId)?.name ?? engineId;

function JoinPanel({ code, guestToken }: { code: string; guestToken: string }) {
  const joinGame = useMutation(api.games.joinGame);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await joinGame({ code, name: name.trim(), guestToken });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join this game.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panel join-panel" onSubmit={submit}>
      <div className="panel-header">
        <h2>Join {code}</h2>
        <span>Open seat</span>
      </div>
      <label>
        Player name
        <input
          autoComplete="name"
          maxLength={28}
          required
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {error ? <p className="validation-message">{error}</p> : null}
      <button className="primary-action" disabled={busy || !name.trim()} type="submit">
        Join Game
      </button>
    </form>
  );
}

function Lobby({ view, guestToken }: { view: GameView; guestToken: string }) {
  const setReadyToStart = useMutation(api.games.setReadyToStart);
  const currentReady = Boolean(view.currentPlayer?.readyToStart);
  const canStart = Boolean(view.currentPlayer && view.players.length >= 2 && !currentReady);
  const shareLink = typeof window === "undefined" ? "" : window.location.href;

  return (
    <section className="game-layout lobby-layout">
      <div className="main-column">
        <section className="panel lobby-roster">
          <div className="panel-header">
            <h2>Players</h2>
            <span>{view.players.length}/4 joined</span>
          </div>
          <div className="roster-list">
            {view.players.map((player) => (
              <div className={`roster-row player-${player.engineId}`} key={player._id}>
                <strong>{player.name}</strong>
                <span>{player.readyToStart ? "Ready" : "Not ready"}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <h2>Share</h2>
            <span>{view.game.code}</span>
          </div>
          <div className="share-box">
            <span>Invite link</span>
            <strong>{shareLink}</strong>
          </div>
          <button
            className="secondary-action"
            type="button"
            onClick={() => navigator.clipboard?.writeText(shareLink)}
          >
            Copy Share Link
          </button>
        </section>
      </div>
      <aside className="control-stack">
        <section className="panel">
          <div className="panel-header">
            <h2>Start</h2>
            <span>{view.players.length >= 2 ? "Ready check" : "Needs 2+"}</span>
          </div>
          <button
            className="primary-action"
            disabled={!canStart}
            type="button"
            onClick={() => setReadyToStart({ gameId: view.game._id, guestToken })}
          >
            {currentReady ? "Waiting For Players" : "Start Game"}
          </button>
        </section>
      </aside>
    </section>
  );
}

function PlacementControls({
  view,
  guestToken,
  selectedTileId,
}: {
  view: GameView;
  guestToken: string;
  selectedTileId: TileId;
}) {
  const stageOrder = useMutation(api.games.stageOrder);
  const removeStagedOrder = useMutation(api.games.removeStagedOrder);
  const completeTurn = useMutation(api.games.completeTurn);
  const [object, setObject] = useState<RpsObject>("rock");
  const [deferral, setDeferral] = useState(0);
  const [error, setError] = useState("");
  const game = view.game;
  const state = game.state;
  const currentPlayer = view.currentPlayer;
  const locked = Boolean(currentPlayer?.completedTurn === game.turn);
  const selectedTile = selectTileView(state, selectedTileId);
  const ownOrders = view.orders.filter(
    (order) => order.playerId === currentPlayer?._id && order.status === "staged",
  );

  const submitOrder = async () => {
    if (!currentPlayer || locked || !selectedTile) {
      return;
    }
    setError("");
    try {
      await stageOrder({
        gameId: game._id,
        guestToken,
        tileId: selectedTile.id,
        object,
        deferral,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not stage that order.");
    }
  };

  return (
    <aside className="control-stack">
      <section className="panel">
        <div className="panel-header">
          <h2>Stage Move</h2>
          <span>{locked ? "Locked" : `Turn ${game.turn}`}</span>
        </div>
        <div className="selection-summary">
          <div>
            <span>Selected polygon</span>
            <strong>{selectedTile?.id ?? "None"}</strong>
          </div>
          <div>
            <span>Current</span>
            <strong>
              {selectedTile?.object ? objectLabel(selectedTile.object) : "Empty"} by{" "}
              {state.players.find((player) => player.id === selectedTile?.owner)?.name ?? "Neutral"}
            </strong>
          </div>
        </div>
        <div className="modal-field">
          <span className="field-label">Object</span>
          <div className="segmented" role="group" aria-label="Object">
            {rpsObjects.map((candidate) => (
              <button
                className={object === candidate ? "active" : ""}
                disabled={locked}
                key={candidate}
                type="button"
                onClick={() => setObject(candidate)}
              >
                {objectLabel(candidate)}
              </button>
            ))}
          </div>
        </div>
        <label>
          Deferral
          <select
            disabled={locked}
            value={deferral}
            onChange={(event) => setDeferral(Number(event.target.value))}
          >
            {Array.from({ length: state.config.maxDeferral + 1 }, (_, index) => (
              <option key={index} value={index}>
                {index === 0 ? "Resolve now" : `Resolve in ${index}`}
              </option>
            ))}
          </select>
        </label>
        {error ? <p className="validation-message">{error}</p> : null}
        <button
          className="primary-action"
          disabled={locked || !selectedTile}
          type="button"
          onClick={submitOrder}
        >
          Stage Order
        </button>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Your Orders</h2>
          <span>{ownOrders.length}</span>
        </div>
        <div className="declaration-actions">
          {ownOrders.length === 0 ? <p className="muted">No staged orders.</p> : null}
          {ownOrders.map((order) => (
            <button
              disabled={locked}
              key={order._id}
              type="button"
              onClick={() => removeStagedOrder({ orderId: order._id, guestToken })}
            >
              Remove {order.object ? objectLabel(order.object) : "hidden"} at {order.tileId}
            </button>
          ))}
        </div>
        <button
          className="primary-action"
          disabled={locked}
          type="button"
          onClick={() => completeTurn({ gameId: game._id, guestToken })}
        >
          {locked ? "Turn Complete" : "Complete Turn"}
        </button>
      </section>
    </aside>
  );
}

function PlayerStatus({ view }: { view: GameView }) {
  return (
    <section className="panel status-rail">
      <div className="panel-header">
        <h2>Turn Status</h2>
        <span>{view.game.phase}</span>
      </div>
      <div className="roster-list">
        {view.players.map((player) => (
          <div className={`roster-row player-${player.engineId}`} key={player._id}>
            <strong>{player.name}</strong>
            <span>{player.completedTurn === view.game.turn ? "Complete" : "Staging"}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RevealPanel({ view }: { view: GameView }) {
  const placement = view.game.placementReveal;
  const automata = view.game.automataReveal;

  if (view.game.phase === "placement" && placement) {
    return (
      <section className="panel reveal-panel">
        <div className="panel-header">
          <h2>Placement Resolution</h2>
          <span>Auto-advancing</span>
        </div>
        <div className="conflict-list">
          {ordersByTile(placement.resolvingOrders).map(([tileId, orders]) => (
            <div key={tileId}>
              <strong>{tileId}</strong>
              <span>
                {orders
                  .map((order) => `${playerName(view.players, order.playerId)}: ${objectLabel(order.object)}`)
                  .join(" vs ")}
              </span>
            </div>
          ))}
        </div>
        <EventLog events={placement.events} />
      </section>
    );
  }

  if (view.game.phase === "automata" && automata) {
    return (
      <section className="panel reveal-panel">
        <div className="panel-header">
          <h2>Automata Resolution</h2>
          <span>Auto-advancing</span>
        </div>
        <EventLog events={automata.events} />
      </section>
    );
  }

  return null;
}

function ActiveGame({ view, guestToken }: { view: GameView; guestToken: string }) {
  const state = view.game.state;
  const [selectedTileId, setSelectedTileId] = useState<TileId>(() => firstTileId(state));

  useEffect(() => {
    if (!selectTileView(state, selectedTileId)) {
      setSelectedTileId(firstTileId(state));
    }
  }, [selectedTileId, state]);

  const pendingResolvingNow = useMemo(
    () => state.pendingOrders.filter((order) => order.resolveTurn === state.turn).length,
    [state],
  );

  return (
    <>
      <section className="game-layout">
        <div className="main-column">
          <Board state={state} selectedTileId={selectedTileId} onSelectTile={setSelectedTileId} />
          <PlayerPanel state={state} />
          <PlayerStatus view={view} />
          <RevealPanel view={view} />
        </div>
        {view.game.phase === "staging" ? (
          <PlacementControls view={view} guestToken={guestToken} selectedTileId={selectedTileId} />
        ) : (
          <aside className="control-stack">
            <section className="panel">
              <div className="panel-header">
                <h2>Resolving</h2>
                <span>{pendingResolvingNow} pending now</span>
              </div>
              <p className="muted">The next stage will advance automatically.</p>
            </section>
          </aside>
        )}
      </section>
      <EventLog events={state.log} />
    </>
  );
}

export default function GameRoom({ code }: GameRoomProps) {
  const guestToken = useGuestToken();
  const view = useQuery(
    api.games.getGameByCode,
    guestToken ? { code, guestToken } : "skip",
  ) as GameView | null | undefined;

  if (!guestToken || view === undefined) {
    return (
      <main className="app-shell">
        <section className="panel">
          <h1>Loading game</h1>
        </section>
      </main>
    );
  }

  if (view === null) {
    return (
      <main className="app-shell">
        <section className="panel">
          <h1>Game not found</h1>
          <p className="muted">Check the code and try again.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p>Game {view.game.code}</p>
          <h1>Rock Paper Scissors Spacetime</h1>
        </div>
        <div className="turn-chip">
          <span>{view.game.phase === "lobby" ? "Lobby" : `Turn ${view.game.turn}`}</span>
          <strong>{view.game.phase}</strong>
        </div>
      </header>

      {!view.currentPlayer && view.game.status === "lobby" ? (
        <JoinPanel code={view.game.code} guestToken={guestToken} />
      ) : view.game.status === "lobby" ? (
        <Lobby view={view} guestToken={guestToken} />
      ) : (
        <ActiveGame view={view} guestToken={guestToken} />
      )}
    </main>
  );
}
