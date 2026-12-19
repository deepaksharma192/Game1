export type Player = "G" | "B";
export type PointId = string;
export type Occupant = Player | null;
export type Board = Record<PointId, Occupant>;
export type MoveType = "slide" | "jump";

export type Move = {
  from: PointId;
  to: PointId;
  over: PointId | null;
  type: MoveType;
};

export type GameState = {
  board: Board;
  turn: Player;
  chainFrom: PointId | null;
  winner: Player | null;
  lastMove: Move | null;
  captured: Record<Player, number>;
  ply: number;
  history: GameState[];
};

const RINGS = ["O", "M", "I"] as const;
export const GREEN_SPOKES = [4, 5, 6, 7];
export const BLUE_SPOKES = [0, 1, 2, 3];
const SPOKE_NAMES = [
  "East",
  "South-east",
  "South",
  "South-west",
  "West",
  "North-west",
  "North",
  "North-east",
];
const RING_NAMES: Record<string, string> = { O: "outer", M: "middle", I: "inner" };

export const POINTS: PointId[] = ["C"];
for (const ring of RINGS) {
  for (let spoke = 0; spoke < 8; spoke += 1) {
    POINTS.push(`${ring}${spoke}`);
  }
}

type Line = { id: string; wrap: boolean; points: PointId[] };

export const LINES: Line[] = [];
for (const ring of RINGS) {
  LINES.push({
    id: `circle-${ring}`,
    wrap: true,
    points: Array.from({ length: 8 }, (_, spoke) => `${ring}${spoke}`),
  });
}
for (let spoke = 0; spoke < 4; spoke += 1) {
  LINES.push({
    id: `diameter-${spoke}`,
    wrap: false,
    points: [
      `O${spoke}`,
      `M${spoke}`,
      `I${spoke}`,
      "C",
      `I${spoke + 4}`,
      `M${spoke + 4}`,
      `O${spoke + 4}`,
    ],
  });
}

export const ADJ: Record<PointId, PointId[]> = {};
export const JUMPS: Record<PointId, { over: PointId; to: PointId }[]> = {};
for (const point of POINTS) {
  ADJ[point] = [];
  JUMPS[point] = [];
}

function addAdj(a: PointId, b: PointId) {
  if (!ADJ[a].includes(b)) ADJ[a].push(b);
  if (!ADJ[b].includes(a)) ADJ[b].push(a);
}

for (const line of LINES) {
  const pts = line.points;
  const n = pts.length;
  for (let idx = 0; idx < n; idx += 1) {
    const next = line.wrap ? (idx + 1) % n : idx + 1;
    if (next < n) addAdj(pts[idx], pts[next]);
  }
  for (let idx = 0; idx < n; idx += 1) {
    for (const dir of [-1, 1]) {
      let midIdx = idx + dir;
      let toIdx = idx + dir * 2;
      if (line.wrap) {
        midIdx = (midIdx + n) % n;
        toIdx = (toIdx + n) % n;
        JUMPS[pts[idx]].push({ over: pts[midIdx], to: pts[toIdx] });
      } else if (toIdx >= 0 && toIdx < n) {
        JUMPS[pts[idx]].push({ over: pts[midIdx], to: pts[toIdx] });
      }
    }
  }
}

export function opponent(player: Player): Player {
  return player === "G" ? "B" : "G";
}

function cloneBoard(board: Board): Board {
  const copy: Board = {};
  for (const point of POINTS) copy[point] = board[point];
  return copy;
}

export function cloneState(state: GameState): GameState {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    chainFrom: state.chainFrom,
    winner: state.winner,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    captured: { G: state.captured.G, B: state.captured.B },
    ply: state.ply,
    history: state.history ? state.history.slice() : [],
  };
}

export function createInitialState(): GameState {
  const board: Board = {};
  for (const point of POINTS) board[point] = null;
  for (const spoke of GREEN_SPOKES) {
    board[`O${spoke}`] = "G";
    board[`M${spoke}`] = "G";
    board[`I${spoke}`] = "G";
  }
  for (const spoke of BLUE_SPOKES) {
    board[`O${spoke}`] = "B";
    board[`M${spoke}`] = "B";
    board[`I${spoke}`] = "B";
  }
  return {
    board,
    turn: "G",
    chainFrom: null,
    winner: null,
    lastMove: null,
    captured: { G: 0, B: 0 },
    ply: 0,
    history: [],
  };
}

export function countPieces(board: Board, player: Player): number {
  return POINTS.reduce((total, point) => total + (board[point] === player ? 1 : 0), 0);
}

export function slidesFrom(state: GameState, from: PointId): Move[] {
  if (state.board[from] !== state.turn || state.chainFrom) return [];
  return ADJ[from]
    .filter((to) => !state.board[to])
    .map((to) => ({ from, to, over: null, type: "slide" as const }));
}

export function jumpsFrom(state: GameState, from: PointId): Move[] {
  const player = state.board[from];
  if (player !== state.turn) return [];
  if (state.chainFrom && state.chainFrom !== from) return [];
  return JUMPS[from]
    .filter((jump) => state.board[jump.over] === opponent(player) && !state.board[jump.to])
    .map((jump) => ({ from, to: jump.to, over: jump.over, type: "jump" as const }));
}

export function movesFrom(state: GameState, from: PointId): Move[] {
  return jumpsFrom(state, from).concat(slidesFrom(state, from));
}

export function allMoves(state: GameState): Move[] {
  if (state.winner) return [];
  return POINTS.filter((point) => state.board[point] === state.turn).flatMap((point) =>
    movesFrom(state, point)
  );
}

export function findMove(state: GameState, from: PointId, to: PointId): Move | null {
  return movesFrom(state, from).find((move) => move.to === to) ?? null;
}

export function applyMove(state: GameState, move: Move): GameState {
  const next = cloneState(state);
  const player = next.turn;
  next.history = (state.history || []).concat([
    cloneState({
      ...state,
      history: [],
    }),
  ]);
  next.board[move.to] = player;
  next.board[move.from] = null;
  if (move.over) {
    next.board[move.over] = null;
    next.captured[player] += 1;
  }
  next.lastMove = { ...move };
  next.ply += 1;

  const foe = opponent(player);
  if (countPieces(next.board, foe) === 0) {
    next.winner = player;
    next.chainFrom = null;
    return next;
  }

  if (move.type === "jump") {
    next.chainFrom = move.to;
    if (jumpsFrom(next, move.to).length) return next;
    next.chainFrom = null;
  } else {
    next.chainFrom = null;
  }

  next.turn = foe;
  if (allMoves(next).length === 0) next.winner = player;
  return next;
}

export function undo(state: GameState): GameState {
  if (!state.history.length) return state;
  const prev = state.history[state.history.length - 1];
  prev.history = state.history.slice(0, -1);
  return prev;
}

export function pointLabel(id: PointId): string {
  if (id === "C") return "Centre";
  return `${SPOKE_NAMES[Number(id.slice(1))]} ${RING_NAMES[id.charAt(0)]}`;
}

function evaluate(state: GameState, me: Player): number {
  if (state.winner === me) return 10000;
  if (state.winner === opponent(me)) return -10000;
  const mine = countPieces(state.board, me);
  const theirs = countPieces(state.board, opponent(me));
  const snapshot = cloneState(state);
  snapshot.turn = me;
  snapshot.chainFrom = state.turn === me ? state.chainFrom : null;
  const myMoves = allMoves(snapshot).length;
  snapshot.turn = opponent(me);
  snapshot.chainFrom = state.turn === opponent(me) ? state.chainFrom : null;
  const theirMoves = allMoves(snapshot).length;
  const centre = state.board.C === me ? 8 : state.board.C === opponent(me) ? -8 : 0;
  return (mine - theirs) * 120 + (myMoves - theirMoves) * 3 + centre;
}

function search(state: GameState, depth: number, alpha: number, beta: number, me: Player): number {
  if (state.winner || depth <= 0) return evaluate(state, me);
  const moves = allMoves(state);
  if (!moves.length) return evaluate(state, me);
  if (state.turn === me) {
    let best = -Infinity;
    for (const move of moves) {
      best = Math.max(best, search(applyMove(state, move), depth - 1, alpha, beta, me));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let worst = Infinity;
  for (const move of moves) {
    worst = Math.min(worst, search(applyMove(state, move), depth - 1, alpha, beta, me));
    beta = Math.min(beta, worst);
    if (beta <= alpha) break;
  }
  return worst;
}

export function chooseMove(state: GameState, depth: number): Move | null {
  const moves = allMoves(state);
  if (!moves.length) return null;
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const next = applyMove(state, move);
    let score = search(next, depth - 1, -Infinity, Infinity, state.turn);
    if (move.type === "jump") score += 6;
    if (move.to === "C") score += 2;
    score += Math.random() * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return best;
}

export function playerName(player: Player): string {
  return player === "G" ? "Jade" : "Lapis";
}
