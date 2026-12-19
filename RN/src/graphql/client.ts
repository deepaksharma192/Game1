/**
 * GraphQL transport stub.
 * Fill EXPO_PUBLIC_GRAPHQL_URL / EXPO_PUBLIC_GRAPHQL_WS_URL and replace
 * the throw sites with your Apollo/urql client when the server is ready.
 */
export const graphqlConfig = {
  httpUrl: process.env.EXPO_PUBLIC_GRAPHQL_URL ?? "",
  wsUrl: process.env.EXPO_PUBLIC_GRAPHQL_WS_URL ?? "",
};

export function isGraphqlConfigured(): boolean {
  return Boolean(graphqlConfig.httpUrl);
}

export async function graphqlRequest<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  if (!graphqlConfig.httpUrl) {
    throw new Error("GraphQL is not connected yet. Set EXPO_PUBLIC_GRAPHQL_URL.");
  }
  const response = await fetch(graphqlConfig.httpUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(payload.errors[0].message);
  }
  return payload.data as T;
}
