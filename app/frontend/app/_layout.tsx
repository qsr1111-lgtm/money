"import { Stack } from \"expo-router\";
import { StatusBar } from \"expo-status-bar\";
import { SafeAreaProvider } from \"react-native-safe-area-context\";
import { GestureHandlerRootView } from \"react-native-gesture-handler\";
import { AuthProvider } from \"../src/auth\";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: \"#080A0F\" }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style=\"light\" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: \"#080A0F\" } }}>
            <Stack.Screen name=\"index\" />
            <Stack.Screen name=\"login\" />
            <Stack.Screen name=\"register\" />
            <Stack.Screen name=\"onboarding\" />
            <Stack.Screen name=\"(tabs)\" />
            <Stack.Screen name=\"add-transaction\" options={{ presentation: \"modal\" }} />
            <Stack.Screen name=\"loans\" />
            <Stack.Screen name=\"subscriptions\" />
            <Stack.Screen name=\"goals\" />
            <Stack.Screen name=\"debts\" />
            <Stack.Screen name=\"budgets\" />
            <Stack.Screen name=\"forecast\" />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
"