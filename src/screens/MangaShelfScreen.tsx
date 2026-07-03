// src/screens/MangaShelfScreen.tsx
// One manga's downloaded chapters. Tap a chapter to read it in-app; each row has
// Export (save a visible copy to the device), Share (OS sheet), and Delete.
// Refreshes on focus and pops back to the shelf once the last chapter is removed.

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  deleteItem,
  exportToDevice,
  hasSavedFolder,
  listChaptersFor,
  shareItem,
  type LibraryItem,
} from "../library/library";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "MangaShelf">;

export default function MangaShelfScreen({ route, navigation }: Props) {
  const { source, mangaId, title } = route.params;
  const [chapters, setChapters] = useState<LibraryItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title });
  }, [title]);

  const refresh = useCallback(() => {
    listChaptersFor(source, mangaId).then(setChapters);
  }, [source, mangaId]);

  useFocusEffect(useCallback(() => refresh(), [refresh]));

  async function doExport(item: LibraryItem) {
    setBusy(item.id);
    try {
      const res = await exportToDevice(item);
      if (res.method === "android-saf") {
        Alert.alert("Exported", `“${item.chapterLabel}” was saved to your folder.`);
      }
    } catch (e: any) {
      Alert.alert("Couldn't export", e.message || "Export failed.");
    } finally {
      setBusy(null);
    }
  }

  async function onExport(item: LibraryItem) {
    // One-time explainer before Android's folder picker (it blocks the storage
    // root / Download root; the grant is remembered afterwards).
    if (Platform.OS === "android" && !(await hasSavedFolder())) {
      Alert.alert(
        "Choose a folder to export into",
        "Android will open a folder picker. It blocks the storage root and the Download root, so:\n\n• tap “CREATE NEW FOLDER” (e.g. “Manga”), or open Documents\n• then tap “Use this folder / Allow”.\n\nYour choice is remembered for next time.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Pick folder", onPress: () => doExport(item) },
        ]
      );
      return;
    }
    doExport(item);
  }

  async function onShare(item: LibraryItem) {
    try {
      await shareItem(item);
    } catch (e: any) {
      Alert.alert("Can't share", e.message);
    }
  }

  function onDelete(item: LibraryItem) {
    Alert.alert("Delete chapter", `Remove “${item.chapterLabel}” from the library?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteItem(item.id);
          const left = await listChaptersFor(source, mangaId);
          if (left.length === 0) navigation.goBack();
          else setChapters(left);
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <FlatList
        data={chapters}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Pressable
              style={styles.readArea}
              onPress={() => navigation.navigate("Viewer", { item })}
            >
              <Text style={styles.chLabel} numberOfLines={1}>
                {item.chapterLabel}
              </Text>
              <Text style={styles.chMeta}>
                {item.pages} pages · {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </Pressable>
            <View style={styles.actions}>
              <Pressable
                style={styles.action}
                onPress={() => onExport(item)}
                hitSlop={8}
                disabled={busy === item.id}
              >
                <Text style={styles.actionText}>
                  {busy === item.id ? "…" : "Export"}
                </Text>
              </Pressable>
              <Pressable style={styles.action} onPress={() => onShare(item)} hitSlop={8}>
                <Text style={styles.actionText}>Share</Text>
              </Pressable>
              <Pressable style={styles.action} onPress={() => onDelete(item)} hitSlop={8}>
                <Text style={[styles.actionText, { color: theme.danger }]}>Delete</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  card: {
    backgroundColor: theme.card,
    borderRadius: theme.radius,
    padding: 14,
    marginBottom: 12,
  },
  readArea: { paddingBottom: 10 },
  chLabel: { color: theme.text, fontSize: 16, fontWeight: "700" },
  chMeta: { color: theme.textDim, fontSize: 13, marginTop: 4 },
  actions: {
    flexDirection: "row",
    gap: 18,
    borderTopColor: theme.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
  },
  action: {},
  actionText: { color: theme.accent, fontWeight: "600" },
});
