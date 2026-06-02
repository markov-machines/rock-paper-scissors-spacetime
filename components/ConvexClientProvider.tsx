"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { useMemo } from "react";

export default function ConvexClientProvider({ children }: { children: React.ReactNode }) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const client = useMemo(
    () => (convexUrl ? new ConvexReactClient(convexUrl) : null),
    [convexUrl],
  );

  if (!client) {
    return (
      <main className="app-shell">
        <section className="panel setup-required">
          <h1>Convex deployment required</h1>
          <p>
            Run <code>npx convex dev</code>, then set <code>NEXT_PUBLIC_CONVEX_URL</code> from
            the generated environment before starting Next.
          </p>
        </section>
      </main>
    );
  }

  return <ConvexProvider client={client}>{children}</ConvexProvider>;
}
