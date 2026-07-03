// src/screens/LibraryScreen.tsx
// The shelf: one card per downloaded manga (cover + title + chapter count).
// Tapping a card opens that title's chapters (MangaShelf). Refreshes on focus so
// a chapter just downloaded shows up — and a new chapter of an existing manga
// folds into that manga's card instead of creating a duplicate.

import React, { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { listManga, type MangaGroup } from "../library/library";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Library">;

export default function LibraryScreen({ navigation }: Props) {
  const [groups, setGroups] = useState<MangaGroup[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      listManga().then((g) => {
        setGroups(g);
        setLoaded(true);
      });
    }, [])
  );

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <FlatList
        data={groups}
        keyExtractor={(g) => g.key}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No downloads yet</Text>
              <Text style={styles.emptyText}>
                Search a title and download a chapter — it'll appear here, grouped
                by manga.
              </Text>
              <Pressable
                style={styles.emptyBtn}
                onPress={() => navigation.navigate("Search")}
              >
                <Text style={styles.emptyBtnText}>Find manga</Text>
              </Pressable>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() =>
              navigation.navigate("MangaShelf", {
                source: item.source,
                mangaId: item.mangaId,
                title: item.title,
              })
            }
          >
            {item.cover ? (
              <Image source={{ uri: item.cover }} style={styles.cover} />
            ) : (
              <View style={[styles.cover, styles.coverPlaceholder]}>
                <Text style={styles.dim}>no{"\n"}cover</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.cardMeta}>
                {item.chapters.length}{" "}
                {item.chapters.length === 1 ? "chapter" : "chapters"}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.card,
    borderRadius: theme.radius,
    padding: 12,
    marginBottom: 12,
  },
  cover: {
    width: 56,
    height: 80,
    borderRadius: 6,
    backgroundColor: theme.cardAlt,
  },
  coverPlaceholder: { alignItems: "center", justifyContent: "center" },
  cardTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
  cardMeta: { color: theme.textDim, fontSize: 13, marginTop: 4 },
  chevron: { color: theme.textDim, fontSize: 28, paddingHorizontal: 4 },
  dim: { color: theme.textDim, fontSize: 11, textAlign: "center" },
  empty: { alignItems: "center", paddingTop: 80, gap: 10 },
  emptyTitle: { color: theme.text, fontSize: 20, fontWeight: "700" },
  emptyText: { color: theme.textDim, textAlign: "center", paddingHorizontal: 30 },
  emptyBtn: {
    marginTop: 10,
    backgroundColor: theme.accent,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: theme.radius,
  },
  emptyBtnText: { color: theme.accentText, fontWeight: "700" },
});
