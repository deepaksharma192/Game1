# GraphQL two-phone play

The React Native app already has live status, match types, and operations. Local play works now. Phone-to-phone play starts when you attach a GraphQL server.

## App env

```bash
EXPO_PUBLIC_GRAPHQL_URL=https://your-api.example/graphql
EXPO_PUBLIC_GRAPHQL_WS_URL=wss://your-api.example/graphql
```

## Files to connect

- `src/graphql/schema.graphql` — server contract
- `src/graphql/operations.ts` — `createMatch`, `joinMatch`, `applyMove`, `matchUpdated`
- `src/graphql/client.ts` — HTTP helper, currently throws until the URL is set
- `src/graphql/types.ts` — `LiveStatus` and `MatchSnapshot`
- `App.tsx` — **Two phones** mode already shows room create/join

## Suggested flow

1. Phone A calls `createMatch` and shows `roomCode`.
2. Phone B calls `joinMatch(roomCode)`.
3. Both subscribe to `matchUpdated(matchId)`.
4. A move calls `applyMove`. The server validates with the same rules as `src/game/engine.ts`.
5. The subscription payload updates board + `live` status on both phones.
