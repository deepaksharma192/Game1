var BG = require("./engine.js");

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

var state = BG.createInitialState();
assert(BG.countPieces(state.board, "G") === 12, "green starts with 12");
assert(BG.countPieces(state.board, "B") === 12, "blue starts with 12");
assert(state.board.C === null, "centre starts empty");

var opening = BG.allMoves(state);
assert(opening.length === 4, "green has 4 opening slides to centre, got " + opening.length);
opening.forEach(function (m) {
  assert(m.to === "C" && m.type === "slide", "opening move should enter centre");
});

state = BG.applyMove(state, { from: "I6", to: "C", over: null, type: "slide" });
assert(state.board.C === "G", "green occupies centre");
assert(state.board.I6 === null, "north inner vacated");
assert(state.turn === "B", "blue to move");

var reply = BG.allMoves(state);
var capture = reply.filter(function (m) {
  return m.from === "I2" && m.to === "I6" && m.over === "C" && m.type === "jump";
});
assert(capture.length === 1, "blue can jump centre and capture, moves=" + JSON.stringify(reply));

state = BG.applyMove(state, capture[0]);
assert(state.board.C === null, "centre emptied by capture");
assert(state.board.I6 === "B", "blue landed on vacated point");
assert(BG.countPieces(state.board, "G") === 11, "green lost one piece");
assert(state.captured.B === 1, "blue capture count");

var undone = BG.undo(state);
assert(undone.board.C === "G", "undo restores centre");
assert(BG.countPieces(undone.board, "G") === 12, "undo restores green piece");

console.log("engine tests passed");
