import { GameState, Move, Player } from "../game/engine";

export type MatchStatus = "waiting" | "live" | "finished";
export type ConnectionMode = "local" | "graphql-pending" | "graphql-live";

export type LiveStatus = {
  title: string;
  detail: string;
  turn: Player;
  jadeLeft: number;
  lapisLeft: number;
  lastMoveLabel: string | null;
  connection: ConnectionMode;
  updatedAt: string;
};

export type MatchSnapshot = {
  id: string;
  roomCode: string;
  status: MatchStatus;
  state: GameState;
  live: LiveStatus;
};

export type ApplyMoveInput = {
  matchId: string;
  from: string;
  to: string;
};

export type GraphqlMatchPayload = {
  id: string;
  roomCode: string;
  status: MatchStatus;
  board: string;
  turn: Player;
  chainFrom: string | null;
  winner: Player | null;
  ply: number;
  jadeCaptured: number;
  lapisCaptured: number;
  lastMove: Move | null;
  live: LiveStatus;
};
