import { StyleSheet, Text, View } from "react-native";
import { LiveStatus } from "../graphql/types";
import { colors } from "../theme";

export function LiveStatusBar({ live }: { live: LiveStatus }) {
  const connectionLabel =
    live.connection === "local"
      ? "Live · local"
      : live.connection === "graphql-live"
        ? "Live · GraphQL"
        : "GraphQL pending";

  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.row}>
        <View style={[styles.dot, live.connection === "local" ? styles.dotLive : styles.dotWait]} />
        <Text style={styles.kicker}>{connectionLabel}</Text>
        <Text style={styles.time}>{new Date(live.updatedAt).toLocaleTimeString()}</Text>
      </View>
      <Text style={styles.title}>{live.title}</Text>
      <Text style={styles.detail}>{live.detail}</Text>
      <View style={styles.counts}>
        <Text style={styles.count}>Jade {live.jadeLeft}</Text>
        <Text style={styles.count}>Lapis {live.lapisLeft}</Text>
      </View>
      {live.lastMoveLabel ? <Text style={styles.last}>{live.lastMoveLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotLive: { backgroundColor: colors.jade },
  dotWait: { backgroundColor: colors.gold },
  kicker: {
    color: colors.gold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: "uppercase",
    flex: 1,
  },
  time: { color: colors.muted, fontSize: 12 },
  title: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  detail: { color: colors.muted, fontSize: 14 },
  counts: { flexDirection: "row", gap: 16, marginTop: 4 },
  count: { color: colors.ink, fontWeight: "600" },
  last: { color: colors.goldSoft, marginTop: 2 },
});
