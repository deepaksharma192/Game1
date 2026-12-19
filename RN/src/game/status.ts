import { ConnectionMode, LiveStatus } from "../graphql/types";
import {
  GameState,
  countPieces,
  movesFrom,
  opponent,
  playerName,
  pointLabel,
} from "./engine";

export function buildLiveStatus(
  state: GameState,
  options: {
    thinking?: boolean;
    selected?: string | null;
    connection?: ConnectionMode;
  } = {}
): LiveStatus {
  const connection = options.connection ?? "local";
  const jadeLeft = countPieces(state.board, "G");
  const lapisLeft = countPieces(state.board, "B");
  const lastMover = state.winner ?? (state.chainFrom ? state.turn : state.lastMove ? opponent(state.turn) : null);
  const lastMoveLabel =
    state.lastMove && lastMover
      ? `${playerName(lastMover)} ${state.lastMove.type === "jump" ? "leaped" : "slid"} ${pointLabel(
          state.lastMove.from
        )} → ${pointLabel(state.lastMove.to)}`
      : null;

  if (state.winner) {
    return {
      title: `${playerName(state.winner)} wins`,
      detail:
        countPieces(state.board, state.winner === "G" ? "B" : "G") === 0
          ? "Every opposing piece has been captured."
          : "The other side has no legal move left.",
      turn: state.turn,
      jadeLeft,
      lapisLeft,
      lastMoveLabel,
      connection,
      updatedAt: new Date().toISOString(),
    };
  }

  if (options.thinking) {
    return {
      title: "Lapis is thinking",
      detail: "Computer is choosing a reply.",
      turn: state.turn,
      jadeLeft,
      lapisLeft,
      lastMoveLabel,
      connection,
      updatedAt: new Date().toISOString(),
    };
  }

  if (state.chainFrom) {
    return {
      title: `${playerName(state.turn)} chain leap`,
      detail: "Continue capturing with the same piece.",
      turn: state.turn,
      jadeLeft,
      lapisLeft,
      lastMoveLabel,
      connection,
      updatedAt: new Date().toISOString(),
    };
  }

  const selectedMoves = options.selected ? movesFrom(state, options.selected) : [];

  if (state.ply === 0) {
    return {
      title: "Jade to move",
      detail: options.selected
        ? selectedMoves.length
          ? "This goti is bold. Tap the amber centre hole to move, or press another Jade goti."
          : "This goti cannot move. Press a different Jade goti."
        : "Press a highlighted Jade goti. It stays bold until you tap the centre hole.",
      turn: state.turn,
      jadeLeft,
      lapisLeft,
      lastMoveLabel,
      connection,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    title: `${playerName(state.turn)} to move`,
    detail: options.selected
      ? selectedMoves.length
        ? "This goti is bold. Tap an amber hole to slide, a red hole to capture, or press another goti."
        : "This goti cannot move. Press a different goti."
      : "Press a highlighted goti. It stays bold until you tap a highlighted hole.",
    turn: state.turn,
    jadeLeft,
    lapisLeft,
    lastMoveLabel,
    connection,
    updatedAt: new Date().toISOString(),
  };
}
