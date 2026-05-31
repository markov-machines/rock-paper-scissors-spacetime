import { describe, expect, it } from "vitest";
import {
  selectOrderedTileViews,
  selectPendingOrdersByTile,
  selectResolvingOrders,
} from "../selectors";
import { applyGameAction, createGameSession } from "../session";

describe("game session reducer", () => {
  it("returns validation errors without mutating the session game", () => {
    const session = createGameSession({ playerCount: 3 });
    const result = applyGameAction(session, {
      type: "declare-placement",
      request: {
        playerId: "missing",
        tileId: "0,0",
        object: "rock",
        deferral: 0,
      },
    });

    expect(result.ok).toBe(false);
    expect(result.state.game).toBe(session.game);
    expect(result.state.draftOrders).toEqual([]);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid-player");
    }
  });

  it("keeps draft orders hidden until finalization reveals pending deferred orders", () => {
    const session = createGameSession({ playerCount: 3 });
    const declared = applyGameAction(session, {
      type: "declare-placement",
      request: {
        playerId: "p1",
        tileId: "0,0",
        object: "paper",
        deferral: 1,
      },
    });

    expect(declared.ok).toBe(true);
    expect(declared.state.draftOrders).toHaveLength(1);
    expect(declared.state.game.pendingOrders).toHaveLength(0);

    const finalized = applyGameAction(declared.state, { type: "finalize-turn" });
    expect(finalized.ok).toBe(true);
    expect(finalized.state.draftOrders).toHaveLength(0);
    expect(finalized.state.game.pendingOrders).toHaveLength(1);
    expect(selectResolvingOrders(finalized.state.game)).toHaveLength(1);
  });

  it("generates deterministic order ids from session state", () => {
    let session = createGameSession({ playerCount: 3 });

    const first = applyGameAction(session, {
      type: "declare-placement",
      request: { playerId: "p1", tileId: "0,0", object: "rock", deferral: 0 },
    });
    expect(first.ok).toBe(true);
    session = first.state;

    const second = applyGameAction(session, {
      type: "declare-placement",
      request: { playerId: "p1", tileId: "1,0", object: "paper", deferral: 0 },
    });
    expect(second.ok).toBe(true);

    expect(second.state.draftOrders.map((order) => order.id)).toEqual(["order-1-1", "order-1-2"]);
    expect(second.state.nextOrderSeq).toBe(3);
  });

  it("does not rewrite static map topology during turn resolution", () => {
    const session = createGameSession({ playerCount: 3 });
    const topologyTile = session.game.map.tiles["0,0"];
    const declared = applyGameAction(session, {
      type: "declare-placement",
      request: { playerId: "p1", tileId: "0,0", object: "rock", deferral: 0 },
    });
    const finalized = applyGameAction(declared.state, { type: "finalize-turn" });

    expect(finalized.state.game.map.tiles["0,0"]).toBe(topologyTile);
    expect(finalized.state.game.tiles["0,0"]).toMatchObject({ owner: "p1", object: "rock" });
  });

  it("selects ordered tile views and groups pending orders by tile", () => {
    const session = createGameSession({ playerCount: 3 });
    const first = applyGameAction(session, {
      type: "declare-placement",
      request: { playerId: "p1", tileId: "0,0", object: "rock", deferral: 1 },
    });
    const second = applyGameAction(first.state, {
      type: "declare-placement",
      request: { playerId: "p2", tileId: "0,0", object: "paper", deferral: 1 },
    });
    const finalized = applyGameAction(second.state, { type: "finalize-turn" });

    expect(selectOrderedTileViews(finalized.state.game)[0].id).toBe("0,0");
    expect(selectOrderedTileViews(finalized.state.game)[0]).toHaveProperty("geometry");
    expect(selectPendingOrdersByTile(finalized.state.game.pendingOrders).get("0,0")).toHaveLength(2);
  });
});
