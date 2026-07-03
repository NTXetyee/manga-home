// src/screens/SearchScreen.tsx
// Search titles across sources (currently MangaDex) or paste a title URL.
// Mirrors the web app's search + URL-load entry points, condensed for mobile.

import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { SOURCES, resolveSource } from "../api/sources";
import type { SearchResult } from "../api/types";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Search">;

export default function SearchScreen({ navigation }: Props) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);

  async function run() {
    const q = query.trim();
    if (!q) return;
    setError(null);
    setLoading(true);
    setResults([]);
    try {
      // A pasted source URL jumps straight to the title.
      const src = resolveSource(q);
      if (src) {
        const id = src.parseId(q);
        if (id) {
          navigation.navigate("Title", { source: src.id, id });
          return;
        }
      }
      // Otherwise search every source in parallel; one failing is non-fatal.
      const lists = await Promise.all(
        SOURCES.map((s) =>
          s.searchManga(q).catch((e) => {
            console.warn(`${s.id} search:`, e.message);
            return [] as SearchResult[];
          })
        )
      );
      const merged = lists.flat();
      setResults(merged);
      if (merged.length === 0) setError("No titles matched. Try different words.");
    } catch (e: any) {
      setError(e.message || "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.h1}>Manga Home</Text>
        <Pressable
          style={styles.libBtn}
          onPress={() => navigation.navigate("Library")}
        >
          <Text style={styles.libBtnText}>Library</Text>
        </Pressable>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Search a title, or paste a MangaDex URL"
          placeholderTextColor={theme.textDim}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={run}
        />
        <Pressable style={styles.searchBtn} onPress={run} disabled={loading}>
          <Text style={styles.searchBtnText}>{loading ? "…" : "Go"}</Text>
        </Pressable>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={theme.accent} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => `${item.source}:${item.id}`}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() =>
                navigation.navigate("Title", {
                  source: item.source,
                  id: item.id,
                  result: item,
                })
              }
            >
              {item.cover ? (
                <Image source={{ uri: item.cover }} style={styles.cover} />
              ) : (
                <View style={[styles.cover, styles.coverPlaceholder]}>
                  <Text style={styles.dim}>no cover</Text>
                </View>
              )}
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  h1: { color: theme.text, fontSize: 24, fontWeight: "700" },
  libBtn: {
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius,
  },
  libBtnText: { color: theme.text, fontWeight: "600" },
  searchRow: { flexDirection: "row", gap: 10, padding: 16 },
  input: {
    flex: 1,
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: theme.radius,
    color: theme.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  searchBtn: {
    backgroundColor: theme.accent,
    borderRadius: theme.radius,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  searchBtnText: { color: theme.accentText, fontWeight: "700", fontSize: 16 },
  error: { color: theme.danger, paddingHorizontal: 16, paddingBottom: 8 },
  grid: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  card: { flex: 1, backgroundColor: theme.card, borderRadius: theme.radius, overflow: "hidden" },
  cover: { width: "100%", aspectRatio: 0.7, backgroundColor: theme.cardAlt },
  coverPlaceholder: { alignItems: "center", justifyContent: "center" },
  cardTitle: { color: theme.text, padding: 10, fontSize: 14, fontWeight: "600" },
  dim: { color: theme.textDim },
});
