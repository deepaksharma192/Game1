(function () {
  "use strict";

  var BG = window.BaraGuti;
  var canvas = document.getElementById("board");
  var ctx = canvas.getContext("2d");
  var stage = document.getElementById("boardStage");
  var pointsLayer = document.getElementById("points");
  var modeSelect = document.getElementById("modeSelect");
  var undoBtn = document.getElementById("undoBtn");
  var newBtn = document.getElementById("newBtn");
  var againBtn = document.getElementById("againBtn");
  var overlay = document.getElementById("overlay");
  var moveLog = document.getElementById("moveLog");

  var state = BG.createInitialState();
  var selected = null;
  var mode = "cpu";
  var busy = false;
  var anim = null;
  var audioCtx = null;
  var pointButtons = {};

  function cssSize() {
    return stage.clientWidth || 720;
  }

  function geom() {
    var size = cssSize();
    var outer = size * 0.4;
    return {
      size: size,
      cx: size / 2,
      cy: size / 2,
      radii: { O: outer, M: outer * (2 / 3), I: outer / 3 },
      piece: Math.max(13, size * 0.032),
      hit: Math.max(18, size * 0.038)
    };
  }

  function pointXY(id, g) {
    if (id === "C") return { x: g.cx, y: g.cy };
    var ring = id.charAt(0);
    var spoke = Number(id.slice(1));
    var angle = (spoke * Math.PI) / 4;
    return {
      x: g.cx + Math.cos(angle) * g.radii[ring],
      y: g.cy + Math.sin(angle) * g.radii[ring]
    };
  }

  function resizeCanvas() {
    var size = cssSize();
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeButtons();
    draw();
  }

  function placeButtons() {
    var g = geom();
    BG.POINTS.forEach(function (id) {
      var btn = pointButtons[id];
      var xy = pointXY(id, g);
      var size = Math.max(28, Math.min(44, g.hit * 2));
      btn.style.width = size + "px";
      btn.style.height = size + "px";
      btn.style.margin = (-size / 2) + "px 0 0 " + (-size / 2) + "px";
      btn.style.left = xy.x + "px";
      btn.style.top = xy.y + "px";
    });
  }

  function occupantName(value) {
    if (value === "G") return "Jade";
    if (value === "B") return "Lapis";
    return "empty";
  }

  function refreshButtons() {
    var legal = {};
    currentMoves().forEach(function (m) {
      legal[m.to] = m;
    });
    var movable = movablePieces();
    BG.POINTS.forEach(function (id) {
      var btn = pointButtons[id];
      var who = occupantName(state.board[id]);
      var extra = "";
      if (state.board[id] === state.turn && !state.winner) extra += ", this turn";
      if (movable[id]) extra += ", can move";
      if (selected === id || state.chainFrom === id) extra += ", bold selected";
      if (legal[id]) extra += legal[id].type === "jump" ? ", highlighted capture hole" : ", highlighted landing hole";
      btn.setAttribute("aria-label", BG.pointLabel(id) + ", " + who + extra);
    });
  }

  function tone(freq, duration, type) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch (err) {
      /* audio is optional */
    }
  }

  function humanTurn() {
    if (state.winner) return false;
    if (mode === "pvp") return true;
    return state.turn === "G";
  }

  function currentMoves() {
    if (state.winner) return [];
    return selected ? BG.movesFrom(state, selected) : BG.allMoves(state);
  }

  function movablePieces() {
    var ids = {};
    if (state.winner) return ids;
    BG.allMoves(state).forEach(function (move) {
      ids[move.from] = true;
    });
    return ids;
  }

  function setStatus() {
    var title = document.getElementById("statusTitle");
    var text = document.getElementById("statusText");
    document.getElementById("countG").textContent = String(BG.countPieces(state.board, "G"));
    document.getElementById("countB").textContent = String(BG.countPieces(state.board, "B"));
    document.getElementById("cardG").classList.toggle("active", state.turn === "G" && !state.winner);
    document.getElementById("cardB").classList.toggle("active", state.turn === "B" && !state.winner);
    document.getElementById("roleG").textContent = mode === "cpu" ? "You" : "Player 1";
    document.getElementById("roleB").textContent = mode === "cpu" ? "Computer" : "Player 2";
    undoBtn.disabled = busy || !(state.history && state.history.length);

    if (state.winner) {
      title.textContent = (state.winner === "G" ? "Jade" : "Lapis") + " wins";
      text.textContent = BG.countPieces(state.board, BG.opponent(state.winner)) === 0
        ? "Every opposing piece has been captured."
        : "The other side has no legal move left.";
      return;
    }

    var side = state.turn === "G" ? "Jade" : "Lapis";
    title.textContent = side + " to move";
    if (state.chainFrom) {
      text.textContent = "Chain leap available. Continue capturing with the same piece.";
    } else if (!humanTurn()) {
      text.textContent = "Computer is thinking…";
    } else if (selected) {
      var moves = currentMoves();
      var jumps = moves.filter(function (m) { return m.type === "jump"; }).length;
      text.textContent = moves.length
        ? "This goti is bold. Tap an amber hole to slide, a red hole to capture, or press another goti."
        : "This goti cannot move. Press a different goti.";
      if (jumps) text.textContent = "This goti is bold. A red hole is a capture. You may leap or press another goti.";
    } else if (state.ply === 0) {
      text.textContent = "Press a highlighted Jade goti. It stays bold until you tap the amber centre hole.";
    } else {
      text.textContent = "Press a highlighted goti. It stays bold until you tap a highlighted hole.";
    }
  }

  function logMove(move, player) {
    var item = document.createElement("li");
    var side = player === "G" ? "Jade" : "Lapis";
    item.textContent = side + " " + (move.type === "jump" ? "leaps " : "slides ") +
      BG.pointLabel(move.from) + " → " + BG.pointLabel(move.to) +
      (move.over ? " × " + BG.pointLabel(move.over) : "");
    moveLog.appendChild(item);
    moveLog.scrollTop = moveLog.scrollHeight;
  }

  function showWinner() {
    if (!state.winner) {
      overlay.classList.remove("show");
      overlay.hidden = true;
      overlay.setAttribute("aria-hidden", "true");
      return;
    }
    document.getElementById("winTitle").textContent = (state.winner === "G" ? "Jade" : "Lapis") + " wins";
    document.getElementById("winText").textContent = BG.countPieces(state.board, BG.opponent(state.winner)) === 0
      ? "The board is cleared of the opposing twelve pieces."
      : "No legal move remains for the other side.";
    overlay.hidden = false;
    overlay.setAttribute("aria-hidden", "false");
    overlay.classList.add("show");
    tone(state.winner === "G" ? 520 : 240, 0.28, "triangle");
  }

  function drawBoardBase(g) {
    var grd = ctx.createRadialGradient(g.cx, g.cy * 0.7, g.size * 0.1, g.cx, g.cy, g.size * 0.72);
    grd.addColorStop(0, "#f3e2bf");
    grd.addColorStop(0.55, "#e2c48d");
    grd.addColorStop(1, "#b8884c");
    ctx.fillStyle = "#2a2118";
    roundRect(8, 8, g.size - 16, g.size - 16, 28);
    ctx.fill();
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.size * 0.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(78, 48, 22, 0.88)";
    ctx.lineWidth = Math.max(2, g.size * 0.006);
    ["O", "M", "I"].forEach(function (ring) {
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, g.radii[ring], 0, Math.PI * 2);
      ctx.stroke();
    });

    var s;
    for (s = 0; s < 8; s += 1) {
      var outer = pointXY("O" + s, g);
      ctx.beginPath();
      ctx.moveTo(g.cx, g.cy);
      ctx.lineTo(outer.x, outer.y);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(78, 48, 22, 0.9)";
    BG.POINTS.forEach(function (id) {
      var xy = pointXY(id, g);
      ctx.beginPath();
      ctx.arc(xy.x, xy.y, Math.max(3, g.size * 0.007), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPiece(x, y, player, g, selectedPiece, turnPiece, movable) {
    var r = g.piece;
    ctx.save();
    ctx.globalAlpha = turnPiece === false ? 0.55 : 1;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.55, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(40, 24, 10, 0.28)";
    ctx.fill();

    if (turnPiece) {
      ctx.beginPath();
      ctx.arc(x, y, r * (movable ? 1.5 : 1.28), 0, Math.PI * 2);
      ctx.fillStyle = player === "G" ? "rgba(184,240,208,0.28)" : "rgba(197,214,255,0.28)";
      if (movable) ctx.fill();
      ctx.strokeStyle = player === "G" ? "#d7ffe8" : "#dce7ff";
      ctx.lineWidth = movable ? 4 : 2.5;
      ctx.stroke();
    }

    if (selectedPiece) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.72, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 220, 120, 0.28)";
      ctx.fill();
      ctx.strokeStyle = "#fff4c8";
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    var glow = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    if (player === "G") {
      glow.addColorStop(0, "#b8f0d0");
      glow.addColorStop(0.45, "#2f9d68");
      glow.addColorStop(1, "#0f4d33");
    } else {
      glow.addColorStop(0, "#c5d6ff");
      glow.addColorStop(0.45, "#3d6fd6");
      glow.addColorStop(1, "#17357a");
    }
    ctx.beginPath();
    ctx.arc(x, y, selectedPiece ? r * 1.18 : r, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.lineWidth = selectedPiece ? 6 : turnPiece ? 2.5 : 1.5;
    ctx.strokeStyle = selectedPiece ? "#fff6d0" : turnPiece ? "#ffffff" : "rgba(255,255,255,0.25)";
    ctx.stroke();
    ctx.restore();
  }

  function drawHints(g) {
    if (state.lastMove) {
      var a = pointXY(state.lastMove.from, g);
      var b = pointXY(state.lastMove.to, g);
      ctx.strokeStyle = "rgba(47, 157, 104, 0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    var seen = {};
    currentMoves().forEach(function (move) {
      if (seen[move.to] && move.type !== "jump") return;
      seen[move.to] = true;
      var xy = pointXY(move.to, g);
      ctx.beginPath();
      ctx.arc(xy.x, xy.y, g.piece * 1.22, 0, Math.PI * 2);
      ctx.fillStyle = move.type === "jump" ? "rgba(210,101,74,0.38)" : "rgba(196,123,18,0.42)";
      ctx.fill();
      ctx.strokeStyle = move.type === "jump" ? "#d2654a" : "#c47b12";
      ctx.lineWidth = 5;
      ctx.stroke();
    });
  }

  function draw() {
    var g = geom();
    ctx.clearRect(0, 0, g.size, g.size);
    drawBoardBase(g);
    drawHints(g);
    var movable = movablePieces();
    BG.POINTS.forEach(function (id) {
      if (anim && (id === anim.from || id === anim.to || id === anim.over)) return;
      if (!state.board[id]) return;
      var xy = pointXY(id, g);
      drawPiece(
        xy.x,
        xy.y,
        state.board[id],
        g,
        selected === id || state.chainFrom === id,
        state.board[id] === state.turn,
        Boolean(movable[id])
      );
    });
    if (anim) {
      var from = pointXY(anim.from, g);
      var to = pointXY(anim.to, g);
      var t = anim.t;
      var x = from.x + (to.x - from.x) * t;
      var y = from.y + (to.y - from.y) * t;
      if (anim.over) {
        var over = pointXY(anim.over, g);
        drawPiece(over.x, over.y, anim.captured, g, false, false, false);
      }
      drawPiece(x, y - Math.sin(t * Math.PI) * 10, anim.player, g, true, true, false);
    }
    refreshButtons();
    setStatus();
  }

  function animateMove(move, player, done) {
    var start = performance.now();
    var duration = move.type === "jump" ? 340 : 240;
    anim = {
      from: move.from,
      to: move.to,
      over: move.over,
      player: player,
      captured: BG.opponent(player),
      t: 0
    };
    function frame(now) {
      anim.t = Math.min(1, (now - start) / duration);
      draw();
      if (anim.t < 1) {
        requestAnimationFrame(frame);
      } else {
        anim = null;
        done();
      }
    }
    requestAnimationFrame(frame);
  }

  function afterMove() {
    busy = false;
    selected = state.chainFrom;
    draw();
    showWinner();
    maybeAi();
  }

  function playMove(move) {
    if (busy || state.winner) return;
    busy = true;
    var player = state.turn;
    tone(move.type === "jump" ? 420 : 300, 0.12, "sine");
    animateMove(move, player, function () {
      state = BG.applyMove(state, move);
      logMove(move, player);
      if (move.type === "jump") tone(180, 0.16, "square");
      afterMove();
    });
  }

  function maybeAi() {
    if (mode !== "cpu" || state.winner || state.turn !== "B") return;
    busy = true;
    setStatus();
    window.setTimeout(function () {
      var move = BG.chooseMove(state, state.chainFrom ? 3 : 4);
      busy = false;
      if (move) playMove(move);
    }, 380);
  }

  function onPoint(id) {
    if (!humanTurn() || busy || state.winner) return;
    var piece = state.board[id];
    if (state.chainFrom) {
      var chainMove = BG.findMove(state, state.chainFrom, id);
      if (chainMove) {
        playMove(chainMove);
        return;
      }
      selected = state.chainFrom;
      draw();
      return;
    }
    if (piece === state.turn) {
      selected = id;
      tone(500, 0.06, "triangle");
      draw();
      return;
    }
    if (selected) {
      var move = BG.findMove(state, selected, id);
      if (move) playMove(move);
    }
  }

  function resetGame() {
    state = BG.createInitialState();
    selected = null;
    busy = false;
    anim = null;
    moveLog.innerHTML = "";
    overlay.classList.remove("show");
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    draw();
  }

  function rebuildLogFromHistory() {
    var steps = (state.history || []).concat([state]);
    var i;
    moveLog.innerHTML = "";
    for (i = 1; i < steps.length; i += 1) {
      if (steps[i].lastMove) logMove(steps[i].lastMove, steps[i - 1].turn);
    }
  }

  function undoMove() {
    if (busy) return;
    if (mode === "cpu") {
      if (state.history.length) state = BG.undo(state);
      while (state.history.length && state.turn === "B") {
        state = BG.undo(state);
      }
    } else if (state.history.length) {
      state = BG.undo(state);
    }
    selected = state.chainFrom;
    overlay.classList.remove("show");
    overlay.hidden = true;
    overlay.setAttribute("aria-hidden", "true");
    rebuildLogFromHistory();
    draw();
  }

  function buildButtons() {
    BG.POINTS.forEach(function (id) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "point-btn";
      btn.addEventListener("click", function () {
        onPoint(id);
      });
      pointsLayer.appendChild(btn);
      pointButtons[id] = btn;
    });
  }

  modeSelect.addEventListener("change", function () {
    mode = modeSelect.value;
    resetGame();
  });
  newBtn.addEventListener("click", resetGame);
  againBtn.addEventListener("click", resetGame);
  undoBtn.addEventListener("click", undoMove);
  window.addEventListener("resize", resizeCanvas);

  buildButtons();
  resizeCanvas();
})();
