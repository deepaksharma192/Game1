import {
  allMoves,
  applyMove,
  countPieces,
  createInitialState,
  undo,
} from "./engine";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

let state = createInitialState();
assert(countPieces(state.board, "G") === 12, "jade starts with 12");
assert(countPieces(state.board, "B") === 12, "lapis starts with 12");
assert(state.board.C === null, "centre starts empty");
assert(allMoves(state).length === 4, "jade has 4 opening slides");

state = applyMove(state, { from: "I6", to: "C", over: null, type: "slide" });
assert(state.board.C === "G", "jade occupies centre");
assert(state.turn === "B", "lapis to move");

const capture = allMoves(state).find(
  (move) => move.from === "I2" && move.to === "I6" && move.over === "C"
);
assert(capture, "lapis can jump the centre");
state = applyMove(state, capture);
assert(countPieces(state.board, "G") === 11, "jade lost one piece");

const restored = undo(state);
assert(countPieces(restored.board, "G") === 12, "undo restores jade");

console.log("engine tests passed");
