(function (root) {
  "use strict";

  var RINGS = ["O", "M", "I"];
  var GREEN_SPOKES = [4, 5, 6, 7];
  var BLUE_SPOKES = [0, 1, 2, 3];
  var SPOKE_NAMES = ["East", "South-east", "South", "South-west", "West", "North-west", "North", "North-east"];
  var RING_NAMES = { O: "outer", M: "middle", I: "inner" };

  var POINTS = ["C"];
  var i;
  var s;
  for (i = 0; i < RINGS.length; i += 1) {
    for (s = 0; s < 8; s += 1) {
      POINTS.push(RINGS[i] + s);
    }
  }

  var LINES = [];
  RINGS.forEach(function (ring) {
    var circle = [];
    for (s = 0; s < 8; s += 1) circle.push(ring + s);
    LINES.push({ id: "circle-" + ring, wrap: true, points: circle });
  });
  for (s = 0; s < 4; s += 1) {
    LINES.push({
      id: "diameter-" + s,
      wrap: false,
      points: ["O" + s, "M" + s, "I" + s, "C", "I" + (s + 4), "M" + (s + 4), "O" + (s + 4)]
    });
  }

  var ADJ = {};
  var JUMPS = {};
  POINTS.forEach(function (p) {
    ADJ[p] = [];
    JUMPS[p] = [];
  });

  function addAdj(a, b) {
    if (ADJ[a].indexOf(b) === -1) ADJ[a].push(b);
    if (ADJ[b].indexOf(a) === -1) ADJ[b].push(a);
  }

  function addJump(from, over, to) {
    JUMPS[from].push({ over: over, to: to });
  }

  LINES.forEach(function (line) {
    var pts = line.points;
    var n = pts.length;
    var idx;
    for (idx = 0; idx < n; idx += 1) {
      var next = line.wrap ? (idx + 1) % n : idx + 1;
      if (next < n) addAdj(pts[idx], pts[next]);
    }
    for (idx = 0; idx < n; idx += 1) {
      var dirs = line.wrap ? [-1, 1] : [-1, 1];
      dirs.forEach(function (dir) {
        var midIdx = idx + dir;
        var toIdx = idx + dir * 2;
        if (line.wrap) {
          midIdx = (midIdx + n) % n;
          toIdx = (toIdx + n) % n;
          addJump(pts[idx], pts[midIdx], pts[toIdx]);
        } else if (toIdx >= 0 && toIdx < n) {
          addJump(pts[idx], pts[midIdx], pts[toIdx]);
        }
      });
    }
  });

  function opponent(player) {
    return player === "G" ? "B" : "G";
  }

  function cloneBoard(board) {
    var copy = {};
    POINTS.forEach(function (p) {
      copy[p] = board[p];
    });
    return copy;
  }

  function cloneState(state) {
    return {
      board: cloneBoard(state.board),
      turn: state.turn,
      chainFrom: state.chainFrom,
      winner: state.winner,
      lastMove: state.lastMove ? Object.assign({}, state.lastMove) : null,
      captured: { G: state.captured.G, B: state.captured.B },
      ply: state.ply,
      history: state.history ? state.history.slice() : []
    };
  }

  function createInitialState() {
    var board = {};
    POINTS.forEach(function (p) {
      board[p] = null;
    });
    GREEN_SPOKES.forEach(function (spoke) {
      board["O" + spoke] = "G";
      board["M" + spoke] = "G";
      board["I" + spoke] = "G";
    });
    BLUE_SPOKES.forEach(function (spoke) {
      board["O" + spoke] = "B";
      board["M" + spoke] = "B";
      board["I" + spoke] = "B";
    });
    return {
      board: board,
      turn: "G",
      chainFrom: null,
      winner: null,
      lastMove: null,
      captured: { G: 0, B: 0 },
      ply: 0,
      history: []
    };
  }

  function countPieces(board, player) {
    var n = 0;
    POINTS.forEach(function (p) {
      if (board[p] === player) n += 1;
    });
    return n;
  }

  function slidesFrom(state, from) {
    var moves = [];
    if (state.board[from] !== state.turn) return moves;
    if (state.chainFrom) return moves;
    ADJ[from].forEach(function (to) {
      if (!state.board[to]) {
        moves.push({ from: from, to: to, over: null, type: "slide" });
      }
    });
    return moves;
  }

  function jumpsFrom(state, from) {
    var moves = [];
    var player = state.board[from];
    if (player !== state.turn) return moves;
    if (state.chainFrom && state.chainFrom !== from) return moves;
    JUMPS[from].forEach(function (jump) {
      if (state.board[jump.over] === opponent(player) && !state.board[jump.to]) {
        moves.push({ from: from, to: jump.to, over: jump.over, type: "jump" });
      }
    });
    return moves;
  }

  function movesFrom(state, from) {
    return jumpsFrom(state, from).concat(slidesFrom(state, from));
  }

  function allMoves(state) {
    var moves = [];
    if (state.winner) return moves;
    POINTS.forEach(function (p) {
      if (state.board[p] === state.turn) {
        moves = moves.concat(movesFrom(state, p));
      }
    });
    return moves;
  }

  function findMove(state, from, to) {
    var list = movesFrom(state, from);
    var i;
    for (i = 0; i < list.length; i += 1) {
      if (list[i].to === to) return list[i];
    }
    return null;
  }

  function applyMove(state, move) {
    var next = cloneState(state);
    var player = next.turn;
    next.history = (state.history || []).concat([cloneState({
      board: state.board,
      turn: state.turn,
      chainFrom: state.chainFrom,
      winner: state.winner,
      lastMove: state.lastMove,
      captured: state.captured,
      ply: state.ply,
      history: []
    })]);
    next.board[move.to] = player;
    next.board[move.from] = null;
    if (move.over) {
      next.board[move.over] = null;
      next.captured[player] += 1;
    }
    next.lastMove = { from: move.from, to: move.to, over: move.over, type: move.type };
    next.ply += 1;

    var foe = opponent(player);
    if (countPieces(next.board, foe) === 0) {
      next.winner = player;
      next.chainFrom = null;
      return next;
    }

    if (move.type === "jump") {
      next.chainFrom = move.to;
      var more = jumpsFrom(next, move.to);
      if (more.length) {
        return next;
      }
      next.chainFrom = null;
    } else {
      next.chainFrom = null;
    }

    next.turn = foe;
    if (allMoves(next).length === 0) {
      next.winner = player;
    }
    return next;
  }

  function undo(state) {
    if (!state.history || !state.history.length) return state;
    var prev = state.history[state.history.length - 1];
    prev.history = state.history.slice(0, -1);
    return prev;
  }

  function pointLabel(id) {
    if (id === "C") return "Centre";
    var ring = RING_NAMES[id.charAt(0)];
    var spoke = SPOKE_NAMES[Number(id.slice(1))];
    return spoke + " " + ring;
  }

  function evaluate(state, me) {
    if (state.winner === me) return 10000;
    if (state.winner === opponent(me)) return -10000;
    var mine = countPieces(state.board, me);
    var theirs = countPieces(state.board, opponent(me));
    var myMoves = 0;
    var theirMoves = 0;
    var snapshot = cloneState(state);
    snapshot.turn = me;
    snapshot.chainFrom = state.turn === me ? state.chainFrom : null;
    myMoves = allMoves(snapshot).length;
    snapshot.turn = opponent(me);
    snapshot.chainFrom = state.turn === opponent(me) ? state.chainFrom : null;
    theirMoves = allMoves(snapshot).length;
    var centre = state.board.C === me ? 8 : state.board.C === opponent(me) ? -8 : 0;
    return (mine - theirs) * 120 + (myMoves - theirMoves) * 3 + centre;
  }

  function search(state, depth, alpha, beta, me) {
    if (state.winner || depth <= 0) return evaluate(state, me);
    var moves = allMoves(state);
    if (!moves.length) return evaluate(state, me);
    var i;
    if (state.turn === me) {
      var best = -Infinity;
      for (i = 0; i < moves.length; i += 1) {
        best = Math.max(best, search(applyMove(state, moves[i]), depth - 1, alpha, beta, me));
        alpha = Math.max(alpha, best);
        if (beta <= alpha) break;
      }
      return best;
    }
    var worst = Infinity;
    for (i = 0; i < moves.length; i += 1) {
      worst = Math.min(worst, search(applyMove(state, moves[i]), depth - 1, alpha, beta, me));
      beta = Math.min(beta, worst);
      if (beta <= alpha) break;
    }
    return worst;
  }

  function chooseMove(state, depth) {
    var moves = allMoves(state);
    if (!moves.length) return null;
    var best = moves[0];
    var bestScore = -Infinity;
    var i;
    for (i = 0; i < moves.length; i += 1) {
      var next = applyMove(state, moves[i]);
      var score = search(next, depth - 1, -Infinity, Infinity, state.turn);
      if (moves[i].type === "jump") score += 6;
      if (moves[i].to === "C") score += 2;
      score += Math.random() * 0.4;
      if (score > bestScore) {
        bestScore = score;
        best = moves[i];
      }
    }
    return best;
  }

  var api = {
    POINTS: POINTS,
    LINES: LINES,
    ADJ: ADJ,
    JUMPS: JUMPS,
    GREEN_SPOKES: GREEN_SPOKES,
    BLUE_SPOKES: BLUE_SPOKES,
    createInitialState: createInitialState,
    cloneState: cloneState,
    countPieces: countPieces,
    slidesFrom: slidesFrom,
    jumpsFrom: jumpsFrom,
    movesFrom: movesFrom,
    allMoves: allMoves,
    findMove: findMove,
    applyMove: applyMove,
    undo: undo,
    opponent: opponent,
    pointLabel: pointLabel,
    chooseMove: chooseMove,
    evaluate: evaluate
  };

  root.BaraGuti = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : global);
