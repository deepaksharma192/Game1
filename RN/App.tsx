import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Board } from "./src/components/Board";
import { LiveStatusBar } from "./src/components/LiveStatusBar";
import {
  GameState,
  PointId,
  applyMove,
  chooseMove,
  createInitialState,
  findMove,
  undo,
} from "./src/game/engine";
import { buildLiveStatus } from "./src/game/status";
import { isGraphqlConfigured } from "./src/graphql/client";
import { colors } from "./src/theme";

type Mode = "cpu" | "local" | "online";

export default function App() {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 32, 420);
  const [mode, setMode] = useState<Mode>("cpu");
  const [state, setState] = useState<GameState>(createInitialState);
  const [selected, setSelected] = useState<PointId | null>(null);
  const [thinking, setThinking] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [onlineNote, setOnlineNote] = useState(
    "Online phone play is ready for GraphQL. Add your server URL, then create or join a room."
  );

  const humanTurn = mode === "local" || (mode === "cpu" && state.turn === "G");
  const live = useMemo(
    () =>
      buildLiveStatus(state, {
        thinking,
        selected,
        connection: mode === "online" ? (isGraphqlConfigured() ? "graphql-live" : "graphql-pending") : "local",
      }),
    [state, thinking, selected, mode]
  );

  useEffect(() => {
    if (mode !== "cpu" || state.winner || state.turn !== "B") return;
    setThinking(true);
    const timer = setTimeout(() => {
      const move = chooseMove(state, state.chainFrom ? 3 : 4);
      if (move) setState((current) => applyMove(current, move));
      setSelected(null);
      setThinking(false);
    }, 420);
    return () => clearTimeout(timer);
  }, [mode, state]);

  function reset(nextMode: Mode = mode) {
    setMode(nextMode);
    setState(createInitialState());
    setSelected(null);
    setThinking(false);
  }

  function onPressPoint(id: PointId) {
    if (mode === "online" || thinking || state.winner || !humanTurn) return;
    if (state.chainFrom) {
      const chainMove = findMove(state, state.chainFrom, id);
      if (chainMove) {
        const next = applyMove(state, chainMove);
        setState(next);
        setSelected(next.chainFrom);
        return;
      }
      setSelected(state.chainFrom);
      return;
    }
    if (state.board[id] === state.turn) {
      setSelected(id);
      return;
    }
    if (selected) {
      const move = findMove(state, selected, id);
      if (move) {
        const next = applyMove(state, move);
        setState(next);
        setSelected(next.chainFrom);
      }
    }
  }

  function onUndo() {
    if (thinking) return;
    let next = undo(state);
    if (mode === "cpu") {
      while (next.history.length && next.turn === "B") next = undo(next);
    }
    setState(next);
    setSelected(next.chainFrom);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.title}>Bara Guti</Text>
        <Text style={styles.subtitle}>React Native · live table status</Text>

        <View style={styles.modes}>
          {(
            [
              ["cpu", "Vs computer"],
              ["local", "Same phone"],
              ["online", "Two phones"],
            ] as const
          ).map(([value, label]) => (
            <Pressable
              key={value}
              onPress={() => reset(value)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={[styles.chip, mode === value && styles.chipOn]}
            >
              <Text style={[styles.chipText, mode === value && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <LiveStatusBar live={live} />
        <Text style={styles.help}>
          Press a goti to make it bold. It stays bold until you tap a highlighted hole. You can press another goti before the move.
        </Text>

        {mode === "online" ? (
          <View style={styles.online}>
            <Text style={styles.onlineTitle}>GraphQL room</Text>
            <Text style={styles.onlineText}>{onlineNote}</Text>
            <TextInput
              value={roomCode}
              onChangeText={setRoomCode}
              placeholder="Room code"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              style={styles.input}
            />
            <View style={styles.actions}>
              <Pressable
                style={styles.btn}
                accessibilityRole="button"
                onPress={() =>
                  setOnlineNote(
                    isGraphqlConfigured()
                      ? "Create match mutation is wired in src/graphql/operations.ts."
                      : "Set EXPO_PUBLIC_GRAPHQL_URL, then call createMatch from src/graphql/client.ts."
                  )
                }
              >
                <Text style={styles.btnText}>Create room</Text>
              </Pressable>
              <Pressable
                style={styles.btn}
                accessibilityRole="button"
                onPress={() =>
                  setOnlineNote(
                    roomCode
                      ? `Join ${roomCode} will use joinMatch once GraphQL is connected.`
                      : "Enter a room code first."
                  )
                }
              >
                <Text style={styles.btnText}>Join room</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Board
          size={boardSize}
          state={state}
          selected={selected}
          disabled={mode === "online" || thinking || Boolean(state.winner) || !humanTurn}
          onPressPoint={onPressPoint}
        />

        <View style={styles.actions}>
          <Pressable
            style={styles.btn}
            onPress={onUndo}
            disabled={!state.history.length || thinking}
            accessibilityRole="button"
            accessibilityLabel="Undo"
          >
            <Text style={styles.btnText}>Undo</Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnPrimary]}
            onPress={() => reset()}
            accessibilityRole="button"
            accessibilityLabel="New game"
          >
            <Text style={styles.btnPrimaryText}>New game</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 16, gap: 14, paddingBottom: 32 },
  title: { color: colors.ink, fontSize: 32, fontWeight: "700" },
  subtitle: { color: colors.muted, marginTop: -8 },
  help: { color: colors.muted, fontSize: 13 },
  modes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: colors.ink },
  chipTextOn: { color: "#24190a", fontWeight: "700" },
  online: {
    backgroundColor: colors.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  onlineTitle: { color: colors.gold, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  onlineText: { color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    color: colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actions: { flexDirection: "row", gap: 10 },
  btn: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnText: { color: colors.ink },
  btnPrimary: { backgroundColor: colors.gold, borderColor: colors.gold },
  btnPrimaryText: { color: "#24190a", fontWeight: "700" },
});
