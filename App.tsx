// App.tsx — navigation root for the Manga Reader app.
import React from "react";
import { StatusBar } from "expo-status-bar";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import SearchScreen from "./src/screens/SearchScreen";
import TitleScreen from "./src/screens/TitleScreen";
import LibraryScreen from "./src/screens/LibraryScreen";
import MangaShelfScreen from "./src/screens/MangaShelfScreen";
import ViewerScreen from "./src/screens/ViewerScreen";
import type { RootStackParamList } from "./src/navigation";
import { theme } from "./src/theme";

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: theme.bg,
    card: theme.bg,
    text: theme.text,
    primary: theme.accent,
    border: theme.border,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: theme.bg },
            headerTintColor: theme.text,
            headerTitleStyle: { fontWeight: "700" },
            contentStyle: { backgroundColor: theme.bg },
          }}
        >
          <Stack.Screen
            name="Search"
            component={SearchScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen name="Title" component={TitleScreen} options={{ title: "" }} />
          <Stack.Screen name="Library" component={LibraryScreen} options={{ title: "Library" }} />
          <Stack.Screen name="MangaShelf" component={MangaShelfScreen} options={{ title: "" }} />
          <Stack.Screen name="Viewer" component={ViewerScreen} options={{ title: "" }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
