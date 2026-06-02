"use client";

import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { api } from "../convex/_generated/api";
import { useGuestToken } from "./useGuestToken";

export default function HomePage() {
  const router = useRouter();
  const guestToken = useGuestToken();
  const createGame = useMutation(api.games.createGame);
  const joinGame = useMutation(api.games.joinGame);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [createdCode, setCreatedCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const shareLink = useMemo(() => {
    if (!createdCode || typeof window === "undefined") {
      return "";
    }
    return `${window.location.origin}/game/${createdCode}`;
  }, [createdCode]);

  const normalizedName = name.trim();
  const canSubmit = Boolean(guestToken && normalizedName && !busy);

  const handleCreate = async () => {
    if (!guestToken || !normalizedName) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await createGame({ name: normalizedName, guestToken });
      setCreatedCode(result.code);
      router.push(`/game/${result.code}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the game.");
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (event: FormEvent) => {
    event.preventDefault();
    if (!guestToken || !normalizedName || !code.trim()) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await joinGame({
        code: code.trim(),
        name: normalizedName,
        guestToken,
      });
      router.push(`/game/${result.code}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not join the game.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-shell entry-shell">
      <header className="app-header">
        <div>
          <p>Online multiplayer</p>
          <h1>Rock Paper Scissors Spacetime</h1>
        </div>
      </header>

      <section className="entry-grid">
        <form className="panel entry-panel" onSubmit={handleJoin}>
          <div className="panel-header">
            <h2>Join or create</h2>
            <span>Guest session</span>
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
          <label>
            Game code
            <input
              autoCapitalize="characters"
              maxLength={10}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </label>
          {error ? <p className="validation-message">{error}</p> : null}
          <div className="entry-actions">
            <button className="primary-action" disabled={!canSubmit || !code.trim()} type="submit">
              Enter Game Code
            </button>
            <button
              className="secondary-action"
              disabled={!canSubmit}
              type="button"
              onClick={handleCreate}
            >
              Create New Game
            </button>
          </div>
        </form>

        <section className="panel entry-panel">
          <div className="panel-header">
            <h2>Share link</h2>
            <span>{createdCode || "After create"}</span>
          </div>
          <div className="share-box">
            <span>Generated after creating a game</span>
            <strong>{shareLink || "No game created yet"}</strong>
          </div>
        </section>
      </section>
    </main>
  );
}
