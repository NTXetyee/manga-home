// src/screens/TitleScreen.tsx
// Load a title's metadata + chapter list, let the user pick chapters and a
// quality, then download each selected chapter and save it as a PDF into the
// local library. This is the native equivalent of the web app's chapter list +
// the /prepare -> /download SSE dance, collapsed into one on-device flow.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { getSource } from "../api/sources";
import type { Chapter, Manga } from "../api/types";
import { downloadChapterImages } from "../download/downloadChapter";
import { saveChapterPdf } from "../library/library";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Title">;

type RowState = { text: string; pct: number; done?: boolean; error?: boolean };

export default function TitleScreen({ route, navigation }: Props) {
  const { source: sourceId, id, result } = route.params;
  const source = getSource(sourceId);

  const [manga, setManga] = useState<Manga | null>(
    result ? { ...result } : null
  );
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [original, setOriginal] = useState(false); // false = data-saver
  const [downloading, setDownloading] = useState(false);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [savedCount, setSavedCount] = useState(0);
  const abort = useRef({ aborted: false });

  useEffect(() => {
    navigation.setOptions({ title: manga?.title || "Loading…" });
  }, [manga?.title]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!source) {
        setError("Unknown source.");
        setLoading(false);
        return;
      }
      try {
        const [m, chs] = await Promise.all([
          source.getManga(id),
          source.getChapters(id, "en"),
        ]);
        if (!active) return;
        setManga(m);
        setChapters(chs);
        if (chs.length === 0) setError("No downloadable chapters found.");
      } catch (e: any) {
        if (active) setError(`Failed to reach ${source.name}. Try again.`);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      abort.current.aborted = true;
    };
  }, [id, sourceId]);

  const allSelected = selected.size > 0 && selected.size === chapters.length;

  function toggle(cid: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(cid) ? next.delete(cid) : next.add(cid);
      return next;
    });
  }
  function selectAll() {
    setSelected(allSelected ? new Set() : new Set(chapters.map((c) => c.id)));
  }

  // Short per-chapter label used in the library (the manga name is the group).
  function chapterLabelFor(c: Chapter): string {
    if (c.chapter) return `Ch. ${c.chapter}`;
    if (c.title) return c.title;
    return "Oneshot";
  }

  async function download() {
    if (selected.size === 0 || !source) return;
    setDownloading(true);
    setSavedCount(0);
    abort.current = { aborted: false };
    const targets = chapters.filter((c) => selected.has(c.id));

    let saved = 0;
    for (const c of targets) {
      if (abort.current.aborted) break;
      try {
        setRows((r) => ({ ...r, [c.id]: { text: "Starting…", pct: 0 } }));
        const images = await downloadChapterImages(source, c.id, {
          dataSaver: !original,
          signal: abort.current,
          onProgress: ({ done, total }) =>
            setRows((r) => ({
              ...r,
              [c.id]: {
                text: `${done}/${total} pages`,
                pct: total ? done / total : 0,
              },
            })),
        });
        setRows((r) => ({ ...r, [c.id]: { text: "Saving PDF…", pct: 1 } }));
        await saveChapterPdf(images, {
          mangaId: id,
          mangaTitle: manga?.title || "Unknown",
          cover: manga?.cover ?? null,
          source: source.id,
          chapterId: c.id,
          chapter: c.chapter,
          chapterLabel: chapterLabelFor(c),
        });
        saved++;
        setSavedCount(saved);
        setRows((r) => ({ ...r, [c.id]: { text: "Saved ✓", pct: 1, done: true } }));
      } catch (e: any) {
        if (e?.message === "aborted") break;
        const msg = e?.message ? String(e.message) : "Download failed";
        console.error("chapter download failed:", c.id, msg, e);
        setRows((r) => ({
          ...r,
          [c.id]: { text: msg.slice(0, 80), pct: 0, error: true },
        }));
      }
    }
    setDownloading(false);
  }

  const headerMeta = useMemo(() => {
    const bits = [manga?.year, manga?.status].filter(Boolean);
    return `${bits.join(" · ")}${bits.length ? " · " : ""}${chapters.length} chapters`;
  }, [manga, chapters.length]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <FlatList
        data={chapters}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={
          <View style={styles.head}>
            {manga && <Text style={styles.title}>{manga.title}</Text>}
            <Text style={styles.meta}>{headerMeta}</Text>
            {error && <Text style={styles.error}>{error}</Text>}
            {chapters.length > 0 && (
              <View style={styles.controls}>
                <Pressable style={styles.chip} onPress={selectAll}>
                  <Text style={styles.chipText}>
                    {allSelected ? "Clear all" : "Select all"}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.chip}
                  onPress={() => setOriginal((v) => !v)}
                >
                  <Text style={styles.chipText}>
                    Quality: {original ? "Original" : "Data-saver"}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const st = rows[item.id];
          const checked = selected.has(item.id);
          const main = item.chapter
            ? `Ch. ${item.chapter}`
            : item.title || "Oneshot";
          const extra = item.chapter && item.title ? ` — ${item.title}` : "";
          const sub = [
            item.volume ? `Vol. ${item.volume}` : null,
            item.pages ? `${item.pages} pages` : null,
            item.group,
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <Pressable
              style={styles.row}
              onPress={() => !downloading && toggle(item.id)}
            >
              <View style={[styles.check, checked && styles.checkOn]}>
                {checked && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowMain} numberOfLines={1}>
                  {main}
                  <Text style={styles.rowExtra}>{extra}</Text>
                </Text>
                {!!sub && <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>}
                {st && (
                  <View style={styles.progressWrap}>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.round(st.pct * 100)}%` },
                          st.done && { backgroundColor: theme.ok },
                          st.error && { backgroundColor: theme.danger },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.status,
                        st.done && { color: theme.ok },
                        st.error && { color: theme.danger },
                      ]}
                    >
                      {st.text}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        }}
        contentContainerStyle={{ paddingBottom: 120 }}
      />

      {chapters.length > 0 && (
        <View style={styles.footer}>
          {savedCount > 0 && (
            <Pressable
              style={styles.libLink}
              onPress={() => navigation.navigate("Library")}
            >
              <Text style={styles.libLinkText}>
                {savedCount} saved · Open Library →
              </Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.downloadBtn, (downloading || selected.size === 0) && styles.btnDisabled]}
            onPress={download}
            disabled={downloading || selected.size === 0}
          >
            <Text style={styles.downloadText}>
              {downloading
                ? "Downloading…"
                : `Download ${selected.size || ""} as PDF`.trim()}
            </Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  center: { flex: 1, backgroundColor: theme.bg, alignItems: "center", justifyContent: "center" },
  head: { padding: 16, gap: 6 },
  title: { color: theme.text, fontSize: 22, fontWeight: "700" },
  meta: { color: theme.textDim },
  error: { color: theme.danger, marginTop: 6 },
  controls: { flexDirection: "row", gap: 10, marginTop: 12 },
  chip: {
    backgroundColor: theme.card,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: theme.radius,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { color: theme.text, fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopColor: theme.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: theme.accent, borderColor: theme.accent },
  checkMark: { color: theme.accentText, fontWeight: "800", fontSize: 14 },
  rowMain: { color: theme.text, fontSize: 16, fontWeight: "600" },
  rowExtra: { color: theme.textDim, fontWeight: "400" },
  rowSub: { color: theme.textDim, fontSize: 13, marginTop: 2 },
  progressWrap: { marginTop: 8 },
  barTrack: { height: 4, backgroundColor: theme.cardAlt, borderRadius: 2, overflow: "hidden" },
  barFill: { height: 4, backgroundColor: theme.accent },
  status: { color: theme.textDim, fontSize: 12, marginTop: 4 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    gap: 10,
    backgroundColor: theme.bg,
    borderTopColor: theme.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  libLink: { alignItems: "center" },
  libLinkText: { color: theme.accent, fontWeight: "600" },
  downloadBtn: {
    backgroundColor: theme.accent,
    borderRadius: theme.radius,
    paddingVertical: 16,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.5 },
  downloadText: { color: theme.accentText, fontWeight: "700", fontSize: 16 },
});
