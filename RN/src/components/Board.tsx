import { GestureResponderEvent, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { GameState, Move, POINTS, PointId, allMoves, movesFrom, pointLabel } from "../game/engine";
import { boardGeom, pointXY } from "../game/geometry";
import { colors } from "../theme";

type Props = {
  size: number;
  state: GameState;
  selected: PointId | null;
  disabled?: boolean;
  onPressPoint: (id: PointId) => void;
};

function nearestPoint(
  x: number,
  y: number,
  size: number,
  board: GameState["board"],
  turn: GameState["turn"]
): PointId | null {
  const geom = boardGeom(size);
  let bestOwn: PointId | null = null;
  let bestOwnDist = geom.piece * 1.75;
  let best: PointId | null = null;
  let bestDist = geom.piece * 2.4;
  for (const id of POINTS) {
    const xy = pointXY(id, geom);
    const dist = Math.hypot(xy.x - x, xy.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = id;
    }
    if (board[id] === turn && dist < bestOwnDist) {
      bestOwnDist = dist;
      bestOwn = id;
    }
  }
  return bestOwn ?? best;
}

export function Board({ size, state, selected, disabled, onPressPoint }: Props) {
  const geom = boardGeom(size);
  const turnMoves = state.winner ? [] : allMoves(state);
  const movable = new Set(turnMoves.map((move) => move.from));
  const shownMoves = selected ? movesFrom(state, selected) : turnMoves;
  const legal: Record<string, Move> = {};
  for (const move of shownMoves) {
    if (!legal[move.to] || move.type === "jump") legal[move.to] = move;
  }

  function handlePress(event: GestureResponderEvent) {
    if (disabled) return;
    const native = event.nativeEvent as GestureResponderEvent["nativeEvent"] & {
      offsetX?: number;
      offsetY?: number;
    };
    const x = native.locationX ?? native.offsetX ?? 0;
    const y = native.locationY ?? native.offsetY ?? 0;
    const id = nearestPoint(x, y, size, state.board, state.turn);
    if (id) onPressPoint(id);
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      pointerEvents="box-only"
      accessibilityRole="button"
      accessibilityLabel="Bara Guti board"
      style={[styles.shell, { width: size, height: size }]}
    >
      <View pointerEvents="none">
        <Svg width={size} height={size} pointerEvents="none">
          <Circle cx={geom.cx} cy={geom.cy} r={size * 0.46} fill={colors.board} />
          {(["O", "M", "I"] as const).map((ring) => (
            <Circle
              key={ring}
              cx={geom.cx}
              cy={geom.cy}
              r={geom.radii[ring]}
              stroke="#4e3016"
              strokeWidth={Math.max(2, size * 0.006)}
              fill="none"
            />
          ))}
          {Array.from({ length: 8 }, (_, spoke) => {
            const outer = pointXY(`O${spoke}`, geom);
            return (
              <Line
                key={spoke}
                x1={geom.cx}
                y1={geom.cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#4e3016"
                strokeWidth={Math.max(2, size * 0.006)}
              />
            );
          })}
          {state.lastMove ? (
            <Line
              x1={pointXY(state.lastMove.from, geom).x}
              y1={pointXY(state.lastMove.from, geom).y}
              x2={pointXY(state.lastMove.to, geom).x}
              y2={pointXY(state.lastMove.to, geom).y}
              stroke={colors.jade}
              strokeWidth={3}
            />
          ) : null}
          {POINTS.map((id) => {
            const xy = pointXY(id, geom);
            return (
              <Circle
                key={`dot-${id}`}
                cx={xy.x}
                cy={xy.y}
                r={Math.max(3, size * 0.008)}
                fill="#4e3016"
              />
            );
          })}
          {POINTS.map((id) => {
            const hint = legal[id];
            if (!hint) return null;
            const xy = pointXY(id, geom);
            const jump = hint.type === "jump";
            return (
              <Circle
                key={`hint-${id}`}
                cx={xy.x}
                cy={xy.y}
                r={geom.piece * 1.22}
                stroke={jump ? colors.danger : "#c47b12"}
                strokeWidth={5}
                fill={jump ? "rgba(210,101,74,0.38)" : "rgba(196,123,18,0.42)"}
              />
            );
          })}
          {POINTS.map((id) => {
            const occupant = state.board[id];
            if (!occupant || occupant !== state.turn || state.winner) return null;
            const xy = pointXY(id, geom);
            const canMove = movable.has(id);
            return (
              <Circle
                key={`turn-${id}`}
                cx={xy.x}
                cy={xy.y}
                r={geom.piece * (canMove ? 1.5 : 1.28)}
                stroke={occupant === "G" ? "#d7ffe8" : "#dce7ff"}
                strokeWidth={canMove ? 4 : 2.5}
                fill={canMove ? (occupant === "G" ? "rgba(184,240,208,0.28)" : "rgba(197,214,255,0.28)") : "none"}
              />
            );
          })}
          {POINTS.map((id) => {
            const occupant = state.board[id];
            if (!occupant) return null;
            const selectedPiece = selected === id || state.chainFrom === id;
            if (!selectedPiece) return null;
            const xy = pointXY(id, geom);
            return (
              <Circle
                key={`bold-${id}`}
                cx={xy.x}
                cy={xy.y}
                r={geom.piece * 1.72}
                stroke="#fff4c8"
                strokeWidth={5}
                fill="rgba(255, 220, 120, 0.28)"
              />
            );
          })}
          {POINTS.map((id) => {
            const occupant = state.board[id];
            if (!occupant) return null;
            const xy = pointXY(id, geom);
            const selectedPiece = selected === id || state.chainFrom === id;
            const isTurnPiece = occupant === state.turn && !state.winner;
            return (
              <Circle
                key={`piece-${id}`}
                cx={xy.x}
                cy={xy.y}
                r={selectedPiece ? geom.piece * 1.18 : geom.piece}
                fill={occupant === "G" ? colors.jade : colors.lapis}
                opacity={isTurnPiece ? 1 : 0.5}
                stroke={selectedPiece ? "#fff6d0" : isTurnPiece ? "#ffffff" : "rgba(255,255,255,0.25)"}
                strokeWidth={selectedPiece ? 6 : isTurnPiece ? 2.5 : 1.5}
              />
            );
          })}
        </Svg>
      </View>
      {POINTS.map((id) => {
        const xy = pointXY(id, geom);
        const who = state.board[id] === "G" ? "Jade" : state.board[id] === "B" ? "Lapis" : "empty";
        const extra = [
          state.board[id] === state.turn && !state.winner ? "this turn" : "",
          movable.has(id) ? "can move" : "",
          selected === id || state.chainFrom === id ? "bold selected" : "",
          legal[id] ? (legal[id].type === "jump" ? "highlighted capture hole" : "highlighted landing hole") : "",
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <View
            key={`a11y-${id}`}
            accessible
            accessibilityLabel={extra ? `${pointLabel(id)}, ${who}, ${extra}` : `${pointLabel(id)}, ${who}`}
            style={[styles.a11y, { left: xy.x - 8, top: xy.y - 8 }]}
          />
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignSelf: "center",
    backgroundColor: colors.boardEdge,
    borderRadius: 28,
    overflow: "hidden",
  },
  a11y: {
    position: "absolute",
    width: 16,
    height: 16,
  },
});
