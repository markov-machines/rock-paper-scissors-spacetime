# RPSS

Playable local prototype for Rock Paper Scissors Spacetime.

## Stack

- Next.js App Router
- React
- TypeScript
- Convex
- Vitest

## Run

```sh
npm install
npx convex dev
```

In another terminal:

```sh
npm run dev
```

Set `NEXT_PUBLIC_CONVEX_URL` from the Convex dev output before launching the Next app. Without it, the app renders a setup message instead of the gameplay UI.

## Verify

```sh
npm test
npm run typecheck
npm run build
```
