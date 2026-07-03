// src/screens/ViewerScreen.tsx
// In-app PDF reader. Reads the saved PDF as base64 and hands it to a WebView
// running pdf.js (see components/pdfViewerHtml). This is what makes the app
// "open PDFs within itself" without a native PDF module — it runs in Expo Go.

import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { displayTitle, readPdfBase64 } from "../library/library";
import { pdfViewerHtml } from "../components/pdfViewerHtml";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Viewer">;

export default function ViewerScreen({ route, navigation }: Props) {
  const { item } = route.params;
  const [base64, setBase64] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: displayTitle(item) });
    let active = true;
    readPdfBase64(item)
      .then((b64) => active && setBase64(b64))
      .catch((e) => active && setError(e.message || "Could not open PDF."));
    return () => {
      active = false;
    };
  }, [item.id]);

  const html = useMemo(
    () => (base64 ? pdfViewerHtml(base64) : null),
    [base64]
  );

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>{error}</Text>
      </View>
    );
  }
  if (!html) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <WebView
      style={styles.web}
      originWhitelist={["*"]}
      // baseUrl gives the page a real https origin so Android reliably loads the
      // cross-origin pdf.js script + worker (an about:blank origin can block it).
      source={{ html, baseUrl: "https://cdnjs.cloudflare.com" }}
      // pdf.js + worker come from a CDN; allow the WebView to reach it.
      javaScriptEnabled
      domStorageEnabled
      mixedContentMode="always"
      startInLoadingState
      renderLoading={() => (
        <View style={styles.center}>
          <ActivityIndicator color={theme.accent} />
        </View>
      )}
      onMessage={(e) => {
        // Optional: surface viewer errors from inside the WebView.
        try {
          const msg = JSON.parse(e.nativeEvent.data);
          if (msg.type === "error") setError(msg.message);
        } catch {}
      }}
    />
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: "#111" },
  center: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  err: { color: theme.danger, padding: 24, textAlign: "center" },
});
